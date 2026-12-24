import Capacitor
class StepStampViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(StepStampMotionPlugin())
        bridge?.registerPluginInstance(StepStampHealthPlugin())
        bridge?.registerPluginInstance(StepStampStoryPlugin())
        bridge?.registerPluginInstance(StepStampFriendsPlugin())
        bridge?.registerPluginInstance(StepStampStorePlugin())
        bridge?.registerPluginInstance(StepStampNotificationPlugin())
        bridge?.registerPluginInstance(StepStampWidgetPlugin())
        bridge?.registerPluginInstance(StepStampSupportPlugin())
    }
}
