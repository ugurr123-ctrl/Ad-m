import Foundation
import Security
import Capacitor

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        // Never forward a session token or password across a redirect.
        completionHandler(nil)
    }
}

@objc(StepStampFriendsPlugin)
public class StepStampFriendsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StepStampFriendsPlugin"
    public let jsName = "StepStampFriends"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise)
    ]
    private let redirectDelegate = NoRedirect()
    private lazy var session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.urlCache = nil
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        config.timeoutIntervalForRequest = 15
        config.timeoutIntervalForResource = 25
        return URLSession(configuration: config, delegate: redirectDelegate, delegateQueue: nil)
    }()
    private let queue = DispatchQueue(label: "com.stepstamp.friends")
    private var pending: [(CAPPluginCall, URL, URLRequest)] = []
    private var inFlight = false

    private func origin() -> URL? {
        guard let raw = Bundle.main.object(forInfoDictionaryKey: "StepStampAPIOrigin") as? String,
              let components = URLComponents(string: raw), components.scheme == "https",
              let host = components.host, !host.isEmpty,
              components.user == nil, components.password == nil, components.query == nil,
              components.fragment == nil, components.path.isEmpty || components.path == "/",
              components.port == nil || components.port == 443 else { return nil }
        var c = components
        c.path = ""
        return c.url
    }
    @objc public func status(_ call: CAPPluginCall) {
        if let url = origin() { call.resolve(["configured": true, "origin": url.absoluteString]) }
        else { call.resolve(["configured": false]) }
    }
    private func key(_ origin: URL) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: "com.stepstamp.friends.session",
         kSecAttrAccount as String: origin.absoluteString]
    }
    private func clear(_ origin: URL) {
        SecItemDelete(key(origin) as CFDictionary)
    }
    private func token(_ origin: URL) -> String? {
        var query = key(origin)
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        query[kSecReturnData as String] = true
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data,
              let saved = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let token = saved["token"] as? String,
              let expires = saved["expiresAt"] as? String,
              let date = expirationDate(expires) else {
            return nil
        }
        guard date > Date() else { clear(origin); return nil }
        return token
    }
    private func expirationDate(_ value: String) -> Date? {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = formatter.date(from: value) { return date }
        formatter.formatOptions = [.withInternetDateTime]
        return formatter.date(from: value)
    }
    private func save(_ origin: URL, _ payload: [String: Any]) -> Bool {
        guard let token = payload["token"] as? String, token.count >= 32, token.count <= 512,
              token.range(of: "^[A-Za-z0-9_-]+$", options: .regularExpression) != nil,
              let expiry = payload["expiresAt"] as? String,
              let date = expirationDate(expiry), date > Date(),
              let data = try? JSONSerialization.data(withJSONObject: ["token": token, "expiresAt": expiry]) else { return false }
        let existing = SecItemUpdate(key(origin) as CFDictionary,
                                     [kSecValueData as String: data] as CFDictionary)
        if existing == errSecSuccess { return true }
        guard existing == errSecItemNotFound else { return false }
        var query = key(origin)
        query[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        query[kSecValueData as String] = data
        return SecItemAdd(query as CFDictionary, nil) == errSecSuccess
    }
    private func validPath(_ path: String, _ method: String) -> Bool {
        if path.isEmpty { return method == "GET" }
        if ["/register","/login","/recover","/logout","/invites","/invites/preview","/invites/accept","/invites/revoke"].contains(path) {
            return method == "POST"
        }
        if path == "/profile" { return ["POST","DELETE"].contains(method) }
        if path.range(of: "^/links/[0-9A-Fa-f-]{36}$", options: .regularExpression) != nil {
            return method == "DELETE"
        }
        if path.range(of: "^/links/[0-9A-Fa-f-]{36}/(steps|location)$", options: .regularExpression) != nil {
            return ["PUT","DELETE"].contains(method)
        }
        if path.range(of: "^/links/[0-9A-Fa-f-]{36}/block$", options: .regularExpression) != nil {
            return ["POST","DELETE"].contains(method)
        }
        if path.range(of: "^/links/[0-9A-Fa-f-]{36}/report$", options: .regularExpression) != nil {
            return method == "POST"
        }
        return false
    }
    @objc public func request(_ call: CAPPluginCall) {
        guard let origin = origin(), let suffix = call.getString("path"),
              let method = call.getString("method"), validPath(suffix, method),
              let url = URL(string: origin.absoluteString + "/api/friends/native" + suffix) else {
            call.reject("native_unavailable"); return
        }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        req.setValue("1", forHTTPHeaderField: "X-StepStamp-Native")
        if let body = call.getObject("body") {
            guard let data = try? JSONSerialization.data(withJSONObject: body), data.count <= 32768 else {
                call.reject("invalid_body"); return
            }
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = data
        }
        queue.async {
            self.pending.append((call, origin, req))
            self.drain()
        }
    }
    private func drain() {
        guard !inFlight, !pending.isEmpty else { return }
        let (call, origin, unsigned) = pending.removeFirst()
        var req = unsigned
        let tokenUsed = token(origin)
        if let tokenUsed = tokenUsed { req.setValue("Bearer " + tokenUsed, forHTTPHeaderField: "Authorization") }
        inFlight = true
        session.dataTask(with: req) { data, response, error in
            self.queue.async {
                defer { self.inFlight = false; self.drain() }
                guard error == nil, let http = response as? HTTPURLResponse,
                      let data = data, data.count <= 1_048_576,
                      (http.statusCode == 204 || http.mimeType == "application/json") else {
                    call.reject("unavailable"); return
                }
                var body: [String: Any] = [:]
                if http.statusCode != 204 {
                    guard let parsed = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                        call.reject("unavailable"); return
                    }
                    body = parsed
                }
                let credentials = body.removeValue(forKey: "session")
                let success = (200..<300).contains(http.statusCode)
                let path = unsigned.url?.path ?? ""
                if success && (path.hasSuffix("/register") || path.hasSuffix("/login") || path.hasSuffix("/recover")) {
                    guard let credentials = credentials as? [String: Any], self.save(origin, credentials) else {
                        call.reject("session_storage_failed"); return
                    }
                }
                if (success && (path.hasSuffix("/logout") ||
                                (path.hasSuffix("/profile") && unsigned.httpMethod == "DELETE") ||
                                (unsigned.httpMethod == "GET" && body["profile"] is NSNull))) ||
                   (http.statusCode == 401 && (body["code"] as? String) == "profile_required") {
                    self.clear(origin)
                }
                // Session material is never returned to JavaScript.
                call.resolve(["status": http.statusCode, "body": body])
            }
        }.resume()
    }
}
