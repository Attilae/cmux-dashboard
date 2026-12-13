/** Shared, deterministic view-model rules. No filesystem or browser dependencies. */
export function contentSignature({ generatedAt, ...content }) {
  return JSON.stringify(content);
}

export function isExplicit(request) {
  return request.requestEvidence ? request.requestEvidence !== 'inferred' : request.kind !== 'asked';
}

export function requestId(session, request, position = 0) {
  const event = request.id || `${request.at || session.lastAssistantAt || session.lastActivity}:${position}`;
  return `${session.agent}:${session.id}:${event}`;
}

export function compareRequests(a, b) {
  return Number(isExplicit(b)) - Number(isExplicit(a)) ||
    String(a.at || '').localeCompare(String(b.at || '')) || a.id.localeCompare(b.id);
}

export function requestCounts(questions, hidden = new Set()) {
  return {
    explicit: questions.filter(isExplicit).length,
    followups: questions.filter((q) => !isExplicit(q)).length,
    hidden: questions.filter((q) => hidden.has(q.id)).length,
  };
}
