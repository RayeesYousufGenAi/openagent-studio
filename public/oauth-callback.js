const q=new URLSearchParams(location.search);
const result={type:"openagent-google-oauth",state:q.get("state"),code:q.get("code"),error:q.has("error")};
history.replaceState(null,"","/oauth/google/callback");
if(window.opener){window.opener.postMessage(result,location.origin);document.body.textContent="Authorization response returned. You may close this window.";}else document.body.textContent="Authorization window lost. Return to OpenAgent Studio and reconnect.";
