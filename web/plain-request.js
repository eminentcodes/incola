export class ScreenError extends Error {}

export function reasonFor(message, fallback) {
  if (/expired or already used|expired|already accepted|already consumed/i.test(message)) return 'This request is no longer open. Ask for a new one.';
  if (/unknown request|invalid invitation|invitation not found/i.test(message)) return "We couldn't find this invitation. Ask the service for a fresh link.";
  if (/public key does not match/i.test(message)) return "The file and the checking code don't match. Confirm both with the organization before you try again.";
  if (/invalid record-source signature|attestation belongs to another/i.test(message)) return "This approval doesn't match the request or the organization that should sign it. Ask them to check the file.";
  if (/registry full or membership already exists/i.test(message)) return 'Either the list is full or this resident already belongs to the area. Check the list before trying again.';
  if (/busy|queue is full/i.test(message)) return 'Another request is in progress. Wait a moment and try again.';
  return fallback;
}

export async function api(path, value) {
  const fallback = path.includes('enrollment') ? "We couldn't finish this step. Check the files and codes with membership staff." : path.includes('confirm') ? "We couldn't confirm this proof. Check the code and invitation before trying again." : path === '/api/prepare' || path === '/api/inspect' ? "We couldn't get this ready to send. Ask the person who set up this device for help." : "We couldn't finish this check. Try again or ask the service for help.";
  let response, data;
  try {
    response = await fetch(path, value ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) } : {});
    data = await response.json();
  } catch { throw new ScreenError("Incola couldn't reach the service. Check that it's running and try again."); }
  if (!response.ok) throw Object.assign(new ScreenError(reasonFor(data.error, fallback)), { status: response.status });
  return data;
}
