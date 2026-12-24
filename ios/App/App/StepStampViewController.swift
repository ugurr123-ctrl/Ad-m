import Capacitor
class StepStampViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(StepStampMotionPlugin())
        bridge?.registerPluginInstance(StepStampHealthPlugin())
        bridge?.registerPluginInstance(StepStampFriendsPlugin())
    }
}
