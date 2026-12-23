/** The frame between the chat and the page, on another origin, passing messages along (after the ext-apps basic-host example). */
const chat = new URL(document.referrer).origin;
const inner = document.createElement("iframe");
inner.name = "view";
inner.style.cssText = "width:100%;height:100%;border:0";
inner.setAttribute("sandbox", "allow-scripts allow-same-origin");
document.body.append(inner);

window.addEventListener("message", (event) => {
  if (event.source === inner.contentWindow) return window.parent.postMessage(event.data, chat);
  if (event.source !== window.parent || event.origin !== chat) return;
  if (event.data?.method !== "ui/notifications/sandbox-resource-ready")
    return inner.contentWindow?.postMessage(event.data, "*");
  const page = inner.contentDocument;
  page?.open();
  page?.write(event.data.params.html);
  page?.close();
});
window.parent.postMessage(
  { jsonrpc: "2.0", method: "ui/notifications/sandbox-proxy-ready", params: {} },
  chat,
);
