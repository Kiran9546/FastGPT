// The API expects "Bearer <token>"; the token itself never goes in a URL.
export const authHeader = (token) => (token ? `Bearer ${token}` : undefined);
