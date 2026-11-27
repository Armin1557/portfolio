// Public files bypass Functions via _routes.json and use Pages' asset cache.
// Only unknown API routes reach this fallback.
export const onRequest=()=>new Response('Not found',{status:404});
