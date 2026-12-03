// Administration was removed; reject every legacy operation.
export const onRequest=()=>new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
