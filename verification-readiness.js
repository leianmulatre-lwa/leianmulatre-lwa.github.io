/* BIG LWA verification readiness.
   Fail-closed until approved identity and college verification providers
   are configured on the server. No documents or school credentials are read. */
(()=> {
 'use strict';
 if(window.BigLWAVerificationReadiness)return;
 const types=Object.freeze(['person','college']);
 const labels=Object.freeze({person:'Person verification',college:'College verification'});
 function result(type){
  if(!types.includes(type))throw new TypeError('Choose person or college verification.');
  return Object.freeze({type,label:labels[type],state:'not_configured',verified:false,providerConfigured:false,verifiedAt:null,expiresAt:null,message:'No approved verification provider is connected yet. No personal documents or school credentials have been collected.'});
 }
 async function status(){
  return Object.freeze({configured:false,person:result('person'),college:result('college'),message:'Verification is not active. BIG LWA will only display a result authenticated by its server after a provider integration is configured.'});
 }
 async function begin(type){
  const current=result(type);
  return Object.freeze({ok:false,type,state:'not_configured',code:'verification_provider_unavailable',message:current.message});
 }
 window.BigLWAVerificationReadiness=Object.freeze({version:1,types,status,begin,canDisplayVerifiedBadge:()=>false});
})();