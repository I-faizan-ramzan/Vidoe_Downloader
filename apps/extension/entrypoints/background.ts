export default defineBackground(() => {
  chrome.runtime.onMessage.addListener((message: { type?: string }) => { if (message?.type === 'open-popup') chrome.action.openPopup(); });
});
