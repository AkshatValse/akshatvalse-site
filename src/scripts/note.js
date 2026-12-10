/**
 * Tell the read beacon (read-beacon.js) that something happened on the page.
 * `label` is "kind:label" from the fixed lists in analytics/events.js, never a
 * value. The beacon sends each label at most once per page load, and nothing
 * at all when it does not run (automated browser, GPC, DNT, another host).
 */
export function note(label) {
  document.dispatchEvent(new CustomEvent('site:note', { detail: label }));
}
