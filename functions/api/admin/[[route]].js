import {handleAdmin} from '../../../server/admin.mjs';
export const onRequest = ({request,env,params}) => handleAdmin(request,env,Array.isArray(params.route)?params.route.join('/'):params.route);
