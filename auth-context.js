let resolveAuthContext;
export const studyFlowAuthReady=new Promise(resolve=>{resolveAuthContext=resolve;});
export function publishStudyFlowAuth(context){if(!resolveAuthContext)return;resolveAuthContext(context);resolveAuthContext=null;}
