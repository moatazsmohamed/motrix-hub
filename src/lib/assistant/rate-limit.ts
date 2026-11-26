export function isAssistantRateLimited(requestCount: number, limit = 60) {
  return requestCount > limit;
}

export function isAssistantChatRateLimited(requestCount: number, limit = 30) {
  return requestCount > limit;
}
