import Foundation
import UIKit
import Capacitor
import StoreKit

@objc(StepStampStorePlugin)
public class StepStampStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StepStampStorePlugin"
    public let jsName = "StepStampStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "snapshot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]
    private let planPeriods = [
        "com.ugurbilgin.stepstamp.pro.monthly": "month",
        "com.ugurbilgin.stepstamp.pro.yearly": "year"
    ]
    private var updatesTask: Task<Void, Never>?
    private var foregroundObserver: NSObjectProtocol?
    private var operationInProgress = false

    override public func load() {
        guard #available(iOS 15.0, *) else { return }
        updatesTask = Task { [weak self] in
            for await result in Transaction.updates {
                guard let self = self else { return }
                if case .verified(let transaction) = result,
                   self.planPeriods[transaction.productID] != nil {
                    await transaction.finish()
                }
                await MainActor.run { self.notifyListeners("storeChanged", data: [:]) }
            }
        }
        foregroundObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
        ) { [weak self] _ in self?.notifyListeners("storeChanged", data: [:]) }
    }

    deinit {
        updatesTask?.cancel()
        if let observer = foregroundObserver { NotificationCenter.default.removeObserver(observer) }
    }

    @available(iOS 15.0, *)
    private func configuredPeriod(_ product: Product) -> String? {
        guard product.type == .autoRenewable, let expected = planPeriods[product.id],
              let period = product.subscription?.subscriptionPeriod,
              period.value == 1 else { return nil }
        switch period.unit {
        case .month: return expected == "month" ? expected : nil
        case .year: return expected == "year" ? expected : nil
        default: return nil
        }
    }

    // A free trial is advertised only for an actual configured seven-day free
    // introductory offer AND this Apple customer's current eligibility.
    @available(iOS 15.0, *)
    private func eligibleSevenDayTrial(_ product: Product) async -> Bool {
        guard let subscription = product.subscription,
              let offer = subscription.introductoryOffer,
              offer.paymentMode == .freeTrial,
              offer.price == 0, offer.periodCount == 1 else { return false }
        let sevenDays = (offer.period.unit == .day && offer.period.value == 7) ||
                        (offer.period.unit == .week && offer.period.value == 1)
        guard sevenDays else { return false }
        return await subscription.isEligibleForIntroOffer
    }

    // StoreKit's currentEntitlements includes subscribed and grace-period transactions.
    // Do not infer entitlement from a purchase click, a cached flag, or a product lookup.
    @available(iOS 15.0, *)
    private func subscriptionSnapshot() async -> [String: Any] {
        var active = false
        for await result in Transaction.currentEntitlements {
            if case .verified(let transaction) = result,
               planPeriods[transaction.productID] != nil,
               transaction.productType == .autoRenewable,
               transaction.revocationDate == nil, !transaction.isUpgraded {
                active = true
            }
        }
        do {
            let products = try await Product.products(for: Array(planPeriods.keys))
            var rows: [[String: Any]] = []
            for product in products {
                guard let period = configuredPeriod(product) else { continue }
                var row: [String: Any] = ["id": product.id, "displayName": product.displayName,
                                          "displayPrice": product.displayPrice, "period": period]
                if await eligibleSevenDayTrial(product) { row["trialDays"] = 7 }
                rows.append(row)
            }
            return ["status": "ready", "entitled": active, "products": rows]
        } catch {
            // Product availability is independent of a verified current entitlement.
            return ["status": "error", "entitled": active, "products": []]
        }
    }

    @objc public func snapshot(_ call: CAPPluginCall) {
        guard #available(iOS 15.0, *) else {
            call.resolve(["status": "unavailable", "entitled": false, "products": []]); return
        }
        Task { @MainActor in call.resolve(await subscriptionSnapshot()) }
    }

    @objc public func purchase(_ call: CAPPluginCall) {
        guard #available(iOS 15.0, *) else { call.resolve(["outcome": "unavailable"]); return }
        guard let id = call.getString("productId"), planPeriods[id] != nil else {
            call.resolve(["outcome": "error"]); return
        }
        Task { @MainActor in
            guard !operationInProgress else { call.resolve(["outcome": "busy"]); return }
            operationInProgress = true
            defer { operationInProgress = false }
            do {
                guard let product = try await Product.products(for: [id]).first,
                      configuredPeriod(product) != nil else {
                    call.resolve(["outcome": "unavailable"]); return
                }
                // Do not silently switch an advertised trial into a paid purchase
                // if offer/eligibility changed since the card was shown.
                if call.getBool("expectTrial") == true {
                    guard await eligibleSevenDayTrial(product) else {
                        call.resolve(["outcome": "unavailable"]); return
                    }
                }
                switch try await product.purchase() {
                case .success(let verification):
                    guard case .verified(let transaction) = verification,
                          transaction.productID == id,
                          transaction.revocationDate == nil,
                          !transaction.isUpgraded else {
                        call.resolve(["outcome": "unverified"]); return
                    }
                    await transaction.finish()
                    call.resolve(["outcome": "success"])
                case .pending: call.resolve(["outcome": "pending"])
                case .userCancelled: call.resolve(["outcome": "cancelled"])
                @unknown default: call.resolve(["outcome": "error"])
                }
            } catch { call.resolve(["outcome": "error"]) }
            notifyListeners("storeChanged", data: [:])
        }
    }

    @objc public func restore(_ call: CAPPluginCall) {
        guard #available(iOS 15.0, *) else { call.resolve(["outcome": "unavailable"]); return }
        Task { @MainActor in
            guard !operationInProgress else { call.resolve(["outcome": "busy"]); return }
            operationInProgress = true
            defer { operationInProgress = false }
            do {
                // An explicit restore action is the only path that requests an App Store sync.
                try await AppStore.sync()
                call.resolve(["outcome": "success"])
            } catch { call.resolve(["outcome": "error"]) }
            notifyListeners("storeChanged", data: [:])
        }
    }
}
