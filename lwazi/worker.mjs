/* L'wazi isolated inference Worker v1. Read-only conversation, no site mutations. */
import {IDENTITY_VERSION,SYSTEM_POLICY,routeMode,publicContext,buildQuestion} from './policy.mjs';
import {FREE_MODELS,rankedFreeModels,inferenceOptions,classifyInferenceFailure,MAX_INFERENCE_ATTEMPTS,MODEL_COOLDOWN_MS} from './free-models.mjs';

const PROJECT='biglwa';
const JWT_KEYS='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const encoder=new TextEncoder();
const JSON_HEADERS={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
const MAX_BODY=12000;
const MAX_IMAGE_BODY=3000000;
const VISION_MODELS=['@cf/google/gemma-4-26b-a4b-it','@cf/meta/llama-4-scout-17b-16e-instruct'];
const FREE_MODEL='@cf/google/gemma-4-26b-a4b-it';
const modelCooldowns=new Map();
const freeEnabled=env=>env.FREE_INFERENCE_ENABLED==='true' && !!env.AI?.run;
const paidEnabled=env=>env.ALLOW_PAID_PROVIDERS==='true';
let jwksCache=null,jwksCacheUntil=0;
async function googleKeys(fetcher,force=false){
  if(!force&&jwksCache&&Date.now()<jwksCacheUntil)return jwksCache;
  const response=await fetcher(JWT_KEYS,{signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error('Firebase verification keys unavailable');
  const data=await response.json();
  if(!Array.isArray(data.keys))throw Error('Invalid Firebase verification keys');
  jwksCache=data;jwksCacheUntil=Date.now()+5*60*1000;
  return data;
}

function origins(env){return new Set(String(env.ALLOWED_ORIGINS||'https://biglwa.com,https://www.biglwa.com').split(',').map(x=>x.trim()).filter(Boolean))}
function isAllowedOrigin(origin,env){
  if(!origin)return true;
  if(origins(env).has(origin))return true;
  try{
    const parsed=new URL(origin);
    return parsed.protocol==='https:' && !parsed.username && !parsed.password &&
      (parsed.hostname==='biglwa-web-staging.pages.dev'||parsed.hostname.endsWith('.biglwa-web-staging.pages.dev')) &&
      parsed.origin===origin;
  }catch{return false}
}
function cors(origin,env){
  const h={'Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  if(origin&&isAllowedOrigin(origin,env)){h['Access-Control-Allow-Origin']=origin;h['Access-Control-Allow-Headers']='Authorization, Content-Type';h['Access-Control-Allow-Methods']='POST, GET, OPTIONS';h['Access-Control-Max-Age']='600'}
  return h;
}
function json(body,status=200,headers={}){return new Response(JSON.stringify(body),{status,headers:{...JSON_HEADERS,...headers}})}
function bearer(req){const auth=req.headers.get('Authorization')||'';return /^Bearer [^\s]+$/.test(auth)?auth.slice(7):''}
function b64u(segment){
  const padded=segment.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-segment.length%4)%4);
  const binary=atob(padded);return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
export async function verifyFirebaseToken(jwt,fetcher=fetch){
  if(!jwt || jwt.length>5000) return null;
  const parts=jwt.split('.');if(parts.length!==3)return null;
  let header,payload;
  try {header=JSON.parse(new TextDecoder().decode(b64u(parts[0])));payload=JSON.parse(new TextDecoder().decode(b64u(parts[1])))}catch{return null}
  const now=Math.floor(Date.now()/1000);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||!header.kid||
     payload.aud!==PROJECT||payload.iss!=='https://securetoken.google.com/'+PROJECT||
     typeof payload.sub!=='string'||!payload.sub||payload.sub.length>128||
     !Number.isFinite(payload.exp)||payload.exp<=now||
     !Number.isFinite(payload.iat)||payload.iat>now+30||payload.iat<now-14*24*3600) return null;
  try {
    let keys=await googleKeys(fetcher);
    let jwk=keys.keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256'));
    // A newly rotated Google signing key may not be in our short-lived cache.
    if(!jwk){keys=await googleKeys(fetcher,true);jwk=keys.keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256'))}
    if(!jwk)return null;
    const publicKey=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    const valid=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,b64u(parts[2]),encoder.encode(parts[0]+'.'+parts[1]));
    return valid?{uid:payload.sub}:null;
  }catch{return null}
}
function buildProvider(provider, mode, question, context, env){
  const full=buildQuestion(question,context);
  const common=[{role:'system',content:SYSTEM_POLICY},{role:'user',content:full}];
  if(provider==='deepseek'){
    return {url:'https://api.deepseek.com/chat/completions',
      headers:{Authorization:'Bearer '+env.DEEPSEEK_API_KEY,'Content-Type':'application/json'},
      body:{model:env.DEEPSEEK_MODEL||'deepseek-flash',messages:common,stream:true,max_tokens:1300,thinking:{type:'disabled'}}};
  }
  return {url:'https://api.anthropic.com/v1/messages',
    headers:{'x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01','Content-Type':'application/json'},
    body:{model:mode==='code'?(env.CLAUDE_CODE_MODEL||'claude-opus-5'):(env.CLAUDE_RESEARCH_MODEL||'claude-sonnet-5'),
      max_tokens:1600,system:SYSTEM_POLICY,messages:[{role:'user',content:full}],stream:true}};
}
export function extractText(provider,data){
  if(!data||typeof data!=='object')return '';
  if(provider==='anthropic')return data.type==='content_block_delta'&&data.delta?.type==='text_delta'?String(data.delta.text||''):'';
  if(provider==='cloudflare')return typeof data.response==='string'?data.response:(typeof data.choices?.[0]?.delta?.content==='string'?data.choices[0].delta.content:'');
  return typeof data.choices?.[0]?.delta?.content==='string'?data.choices[0].delta.content:'';
}
function writeEvent(controller,event){controller.enqueue(encoder.encode('data: '+JSON.stringify(event)+'\n\n'))}
export function normalizeStream(upstream,provider,mode,model){
  const decoder=new TextDecoder();let buffer='',outputChars=0,hasError=false,incomplete=false;
  const transform=new TransformStream({
    start(controller){writeEvent(controller,{type:'meta',provider,model:model||null,mode})},
    transform(chunk,controller){
      buffer+=decoder.decode(chunk,{stream:true});
      buffer=buffer.replace(/\r\n/g,'\n');
      let end;
      while((end=buffer.indexOf('\n\n'))!==-1){
        const block=buffer.slice(0,end);buffer=buffer.slice(end+2);
        const data=block.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
        if(!data||data==='[DONE]')continue;
        let parsed;try{parsed=JSON.parse(data)}catch{continue}
        if(parsed.type==='error'||parsed.error){
          hasError=true;writeEvent(controller,{type:'error',code:'provider_stream_error'});continue;
        }
        const reason=parsed.choices?.[0]?.finish_reason||parsed.delta?.stop_reason||parsed.stop_reason;
        if(['length','max_tokens','max_output_tokens'].includes(reason))incomplete=true;
        const delta=extractText(provider,parsed);
        if(delta&&!hasError&&outputChars+delta.length>32000)incomplete=true;
        if(delta&&!hasError&&outputChars<32000){
          const safe=delta.slice(0,32000-outputChars);outputChars+=safe.length;
          writeEvent(controller,{type:'delta',text:safe});
        }
      }
    },
    flush(controller){
      if(!hasError&&outputChars===0)writeEvent(controller,{type:'error',code:'empty_response'});
      else if(!hasError)writeEvent(controller,{type:'done',mode,incomplete});
    }
  });
  return upstream.pipeThrough(transform);
}
export async function queryProvider(mode,question,context,env,fetcher=fetch,requiredProvider=null){
  const preferred=requiredProvider?[requiredProvider]:(mode==='fast'?['deepseek','anthropic']:['anthropic','deepseek']);
  let attempted=false,lastCode='providers_unavailable',lastProvider=null,lastUpstreamStatus=null;
  for(const name of preferred){
    if(name==='deepseek'&&!env.DEEPSEEK_API_KEY)continue;
    if(name==='anthropic'&&!env.ANTHROPIC_API_KEY)continue;
    attempted=true;lastProvider=name;
    const spec=buildProvider(name,mode,question,context,env);
    try{
      // Per-provider deadline includes streamed output and cannot hang indefinitely.
      const response=await fetcher(spec.url,{method:'POST',headers:spec.headers,body:JSON.stringify(spec.body),signal:AbortSignal.timeout(85000)});
      if(!response.ok){
        lastUpstreamStatus=response.status;
        lastCode=response.status===402?'provider_billing_required':'provider_http_'+response.status;
        continue;
      }
      if(!response.body){lastCode='empty_provider_stream';continue}
      return {provider:name,model:spec.body.model,body:normalizeStream(response.body,name,mode,spec.body.model)};
    }catch{/* Try the other configured provider once; no client secrets or prompts logged. */}
  }
  return {error:attempted?lastCode:'no_model_configured',provider:lastProvider,upstream_status:lastUpstreamStatus};
}
export async function queryFreeModel(mode,question,context,env,clock=()=>Date.now()){
  if(env.FREE_INFERENCE_ENABLED!=='true')return {error:'free_inference_not_enabled'};
  if(!env.AI?.run)return {error:'free_ai_binding_missing'};
  const candidates=rankedFreeModels(mode),now=clock();
  let attempted=0,lastError='free_model_unavailable',lastModel=null;
  // Only temporarily unready models have cooldowns. The preferred model returns
  // to rank #1 automatically as soon as its cooldown expires.
  for(const model of candidates){
    if(attempted>=MAX_INFERENCE_ATTEMPTS)break;
    if((modelCooldowns.get(model.id)||0)>now)continue;
    attempted++;lastModel=model;
    const opts=inferenceOptions(model,mode);
    opts.messages=[{role:'system',content:SYSTEM_POLICY},{role:'user',content:buildQuestion(question,context)}];
    try{
      const stream=await env.AI.run(model.model,opts);
      if(!stream?.pipeThrough)throw Error('Free model stream unavailable');
      modelCooldowns.delete(model.id);
      return {provider:'cloudflare',model:model.model,rank:1+candidates.indexOf(model),attempts:attempted,body:normalizeStream(stream,'cloudflare',mode,model.model)};
    }catch(error){
      const kind=classifyInferenceFailure(error);
      // The DAILY neuron allowance is shared by every model. More retries
      // cannot restore account quota and only burn additional compute.
      if(kind==='shared_quota_or_billing')return {error:'shared_free_quota_exhausted',provider:'cloudflare',attempts:attempted};
      lastError=kind==='model_requires_paid_plan'?'free_model_requires_paid_plan':'free_model_unavailable';
      modelCooldowns.set(model.id,now+(kind==='model_requires_paid_plan'?3600000:MODEL_COOLDOWN_MS));
    }
  }
  return {error:attempted===0?'free_models_cooling_down':lastError,provider:'cloudflare',model:lastModel?.model||null,attempts:attempted,retry_after_seconds:Math.ceil(Math.max(0,Math.min(...candidates.map(m=>modelCooldowns.get(m.id)||now))-now)/1000)};
}
export async function queryFreeVision(question,image,env){
  if(!freeEnabled(env))return {error:'free_inference_not_enabled'};
  if(typeof image!=='string'||image.length>2800000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))
    return {error:'invalid_image'};
  const prompt=String(question||'Describe what is visible in this image clearly and concisely.').trim().slice(0,500);
  let lastError='vision_unavailable';
  for(const model of VISION_MODELS){
    try{
      const result=await env.AI.run(model,{
        messages:[
          {role:'system',content:SYSTEM_POLICY+'\nDescribe the actual uploaded image. Never invent visible details or identify people. If a chart or equation is present, state uncertainty when text is unclear. Do not claim to browse the web.'},
          {role:'user',content:[
            {type:'text',text:prompt},
            {type:'image_url',image_url:{url:image}}
          ]}
        ],
        max_completion_tokens:550,temperature:0.15,stream:false,
        ...(model==='@cf/google/gemma-4-26b-a4b-it'?{chat_template_kwargs:{enable_thinking:false}}:{})
      });
      const answer=typeof result?.response==='string'?result.response:
        typeof result?.choices?.[0]?.message?.content==='string'?result.choices[0].message.content:'';
      if(!answer.trim())throw Error('empty_vision_response');
      return {answer:answer.slice(0,2500),model,provider:'cloudflare'};
    }catch(error){
      const kind=classifyInferenceFailure(error);
      if(kind==='shared_quota_or_billing')return {error:'shared_free_quota_exhausted'};
      if(kind==='model_requires_paid_plan')continue;
      lastError='vision_model_unavailable';
    }
  }
  return {error:lastError};
}

export function resetModelCooldownsForTest(){modelCooldowns.clear()}

export default {
  async fetch(request,env){
    const origin=request.headers.get('Origin');
    const allowed=isAllowedOrigin(origin,env);
    if(!allowed)return json({error:'origin_not_allowed'},403);
    const headers=cors(origin,env);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    const path=new URL(request.url).pathname;
    if(request.method==='GET'&&path==='/health'){
      return json({service:'lwazi',identity:IDENTITY_VERSION,ready:freeEnabled(env)||paidEnabled(env)&&!!(env.DEEPSEEK_API_KEY||env.ANTHROPIC_API_KEY),free_model:FREE_MODEL,free_models:rankedFreeModels('research').map(m=>({id:m.id,label:m.label,model:m.model})),free_enabled:freeEnabled(env),paid_enabled:paidEnabled(env),vision_enabled:freeEnabled(env)},200,headers);
    }
    const isImageRequest=path==='/api/lwazi/image';
    if(request.method!=='POST'||(path!=='/api/lwazi'&&!isImageRequest))return json({error:'not_found'},404,headers);
    // Private pilot only. No production public inference until quotas/rate-limits exist.
    if(!env.LWAZI_ALLOWED_UIDS)return json({error:'pilot_access_not_configured'},503,headers);
    const token=bearer(request);
    const identity=await verifyFirebaseToken(token);
    if(!identity)return json({error:'authentication_required'},401,headers);
    const allowlist=new Set(String(env.LWAZI_ALLOWED_UIDS).split(',').map(x=>x.trim()));
    if(!allowlist.has(identity.uid))return json({error:'pilot_access_denied'},403,headers);
    const sizeLimit=isImageRequest?MAX_IMAGE_BODY:MAX_BODY;
    if(Number(request.headers.get('Content-Length'))>sizeLimit)return json({error:'request_too_large'},413,headers);
    let body;
    try{
      const raw=await request.text();if(raw.length>sizeLimit)return json({error:'request_too_large'},413,headers);
      body=JSON.parse(raw);
    }catch{return json({error:'invalid_json'},400,headers)}
    if(isImageRequest){
      if(!body||typeof body.image!=='string'||typeof body.question!=='string'||body.question.length>500)
        return json({error:'invalid_image'},400,headers);
      const result=await queryFreeVision(body.question,body.image,env);
      if(result.error)return json({error:result.error},result.error==='invalid_image'?400:result.error==='shared_free_quota_exhausted'?429:503,headers);
      return json(result,200,headers);
    }
    if(!body||typeof body.question!=='string'||!body.question.trim()||body.question.length>1500) return json({error:'invalid_question'},400,headers);
    const mode=routeMode(body.question,body.mode);
    const context=publicContext(body.context);
    // An explicit high-thinking request is always eligible for the free model router.
    if(body.deep===true)body.mode='deep';
    if(body.provider!=null&&!['deepseek','anthropic','cloudflare'].includes(body.provider))return json({error:'invalid_provider'},400,headers);
    // Cost-first routing: never invoke a paid provider unless explicitly allowed
    // by a separate Worker environment setting. API keys alone cannot enable billing.
    if(body.provider&&body.provider!=='cloudflare'&&!paidEnabled(env))return json({error:'paid_providers_disabled',provider:body.provider},403,headers);
    const result=(body.provider==='deepseek'||body.provider==='anthropic')?
      await queryProvider(mode,body.question.trim(),context,env,fetch,body.provider):
      await queryFreeModel(mode,body.question.trim(),context,env);
    if(result.error)return json({error:result.error,provider:result.provider||null,upstream_status:result.upstream_status||null,retry_after_seconds:result.retry_after_seconds||null},result.upstream_status===402?402:result.error==='shared_free_quota_exhausted'?429:503,headers);
    return new Response(result.body,{status:200,headers:{...headers,'Content-Type':'text/event-stream; charset=utf-8','X-Accel-Buffering':'no'}});
  }
};
