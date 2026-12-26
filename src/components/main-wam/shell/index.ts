/* Main WAM's frame. Docs: docs/main-wam/KIT.md §Shell. */
export { MainWamShell, type ShellGreeting } from "./MainWamShell";
export { BottomNav, type TabBadges } from "./BottomNav";
export { ShellActions, ShellChrome, ShellIndicator } from "./ShellSlots";
export { ScreenContent, ScreenSection, Stack } from "./Layout";
export { KeepScreen, ScreenLoading, useForgetScreens } from "./KeptScreens";
export { SignInFirst } from "./SignInFirst";
export { ScreenFailed } from "./ScreenFailed";
