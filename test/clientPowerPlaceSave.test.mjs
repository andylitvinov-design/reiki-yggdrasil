import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { saveClientPowerPlaceComposition, clientPowerPlaceSaveLocked } from "../src/lib/clientPowerPlaceSave.js";
import { createPowerPlaceCompositionWithDependencies } from "../src/lib/powerPlaceClient.js";

const draft = Object.freeze({
  id:"existing-draft", title:"АДП2 монеты", profile_id:"synthetic-master",
  constructor_type:"star", geometry:6, star_variant:"closed", star_format_variant:"classic",
  object_refs:Object.freeze({template:"synthetic-template"})
});
const clientMeta={client_key:"synthetic-client",client_name:"Synthetic",source_composition_id:"existing-draft",result_composition_id:"",status:"saved_for_client"};
const payload={...draft,id:undefined,object_refs:{...draft.object_refs,__client_work:clientMeta}};
const session={access_token:"synthetic-noncredential"};
function transport({count=0,countError=false,postError=false,empty=false,hydrateError=false}={}){
 let posts=0;
 const stages=[];
 const create=(value,plan,auth,{onStage})=>createPowerPlaceCompositionWithDependencies(value,plan,auth,{
   onStage:(stage)=>{stages.push(stage);onStage(stage)},
   countRows:async()=>{if(countError)throw Error("secret count diagnostics");return count;},
   insertRows:async p=>{
     posts++;
     assert.equal(p.constructor_type,"star");assert.equal(p.star_variant,"closed");assert.equal(p.star_format_variant,"classic");
     assert.equal(p.object_refs.__client_work.client_key,"synthetic-client");
     if(postError)throw Error("secret provider payload");
     return empty?[]:[{...p,id:"saved-mock"}];
   },
   hydrateRows:async rows=>{if(hydrateError)throw Error("secret signed url error");return rows;}
 });
 return {create,get posts(){return posts},stages};
}
async function run(options){
 const mock=transport(options),messages=[];
 const value=await saveClientPowerPlaceComposition({create:mock.create,payload,plan:"start",session,onProgress:m=>messages.push(m)});
 assert.ok(!JSON.stringify(value).includes("secret"));
 return {value,mock,messages};
}
{
 const {value,mock,messages}=await run();
 assert.equal(value.status,"success");assert.equal(value.row.id,"saved-mock");assert.equal(mock.posts,1);
 assert.deepEqual(mock.stages,["countRows","POST","insertReturned","hydrate"]);
 assert.equal(messages.length,4);
}
{
 const {value,mock}=await run({countError:true});
 assert.equal(value.status,"error");assert.equal(value.code,"CLIENT_SAVE_LIMIT_CHECK");assert.equal(mock.posts,0);
 assert.equal(clientPowerPlaceSaveLocked(value.status),false);
}
{
 const {value,mock}=await run({count:7});
 assert.equal(value.code,"CLIENT_SAVE_LIMIT_CHECK");assert.equal(mock.posts,0);
}
{
 const {value,mock}=await run({postError:true});
 assert.equal(value.status,"uncertain");assert.equal(value.code,"CLIENT_SAVE_INSERT_UNCONFIRMED");assert.equal(mock.posts,1);
 assert.equal(clientPowerPlaceSaveLocked(value.status),true);
}
{
 const {value,mock}=await run({empty:true});
 assert.equal(value.status,"uncertain");assert.equal(value.code,"CLIENT_SAVE_RECEIPT_MISSING");assert.equal(mock.posts,1);
}
{
 const {value,mock}=await run({hydrateError:true});
 assert.equal(value.status,"saved-pending");assert.equal(value.row.id,"saved-mock");assert.equal(value.row.__hydration_warning,true);
 assert.ok(!Object.hasOwn(value.row,"__hydration_error"));assert.equal(mock.posts,1);assert.equal(clientPowerPlaceSaveLocked(value.status),true);
}
// Exercise the actual client-save handler with dependency-injected synthetic setters.
const source=readFileSync(new URL("../src/pages/ProfileLitePage.jsx",import.meta.url),"utf8");
const handlerText=source.slice(source.indexOf("const handleSaveCompositionForClient = async () => {"),source.indexOf("const handleCompositionDelete = async",source.indexOf("const handleSaveCompositionForClient = async () => {")));
const uiText=readFileSync(new URL("../src/pages/profile-lite/ProfileLitePowerPlaceModuleBase.jsx",import.meta.url),"utf8");
function setup(options) {
 const mock=transport(options); let form={isOpen:true,clientKey:"synthetic-client",clientName:"Synthetic",clientPhotoId:"",requestText:"synthetic request",status:"idle"};
 let selected="synthetic-client",list=[],message="",status="",error="",navigated=0;
 const deps={
  profile:{id:"synthetic-master"}, session, hasProfileLiteSessionCredential:()=>true,
  clientSaveInFlight:{current:false}, clientPowerPlaceSaveLocked, saveClientPowerPlaceComposition,
  get clientSaveForm(){return form}, clientDirectory:[{key:"synthetic-client",client_name:"Synthetic"}], compositionDraft:draft,
  withDefaultMotionSettings:x=>x, uniqueCompositionCopyTitle:x=>x, powerPlaceCompositions:[], accountPlan:"start",
  createPowerPlaceComposition:mock.create, EMPTY_CLIENT_SAVE_FORM:{isOpen:false,status:"idle"},
  setClientSaveForm:fn=>{form=typeof fn==="function"?fn(form):fn}, setMandalasError:v=>{error=v}, setMandalasStatus:v=>{status=v},
  setCompositionMessage:v=>{message=v}, setPowerPlaceCompositions:fn=>{list=fn(list)}, setSelectedClientKey:v=>{selected=v},
  openServicesTab:()=>{navigated++}
 };
 // Rewrite one scope-bound form read to a getter so a second click sees the actual newest form.
 const names=Object.keys(deps).filter(n=>n!=="clientSaveForm");
 const runner=Function(...names,"getForm",handlerText.replace(/\bclientSaveForm\b/g,"getForm()")+"\nreturn handleSaveCompositionForClient;");
 const handler=runner(...names.map(n=>deps[n]),()=>form);
 return {handler,mock,get state(){return {form,selected,list,message,status,error,navigated}}};
}
{
 const x=setup({postError:true}); await x.handler(); await x.handler();
 assert.equal(x.mock.posts,1);assert.equal(x.state.form.status,"uncertain");assert.equal(x.state.form.requestText,"synthetic request");
 assert.equal(x.state.form.clientKey,"synthetic-client");assert.equal(x.state.list.length,0);assert.equal(x.state.navigated,0);assert.doesNotMatch(x.state.error,/secret/);
}
{
 const x=setup({hydrateError:true}); await x.handler(); await x.handler();
 assert.equal(x.mock.posts,1);assert.equal(x.state.form.status,"saved-pending");assert.equal(x.state.navigated,0);
 assert.equal(x.state.list[0].id,"saved-mock");assert.equal(x.state.list[0].object_refs.__client_work.result_composition_id,"saved-mock");
 assert.match(x.state.message,/Изображения/);
}
{
 const x=setup({}); await x.handler();
 assert.equal(x.mock.posts,1);assert.equal(x.state.navigated,1);assert.equal(x.state.form.status,"success");assert.equal(x.state.list[0].id,"saved-mock");
}
assert.ok(uiText.includes("disabled={isClientSaveLocked} type=\"button\" onClick={onClientSaveSubmit}"));
assert.ok(uiText.includes('role="status" aria-live="polite" className={["error", "uncertain"].includes(clientSaveForm.status)'));
assert.equal(draft.id,"existing-draft");assert.equal(draft.object_refs.template,"synthetic-template");
console.log("client Power Place save: 9 synthetic scenarios passed");
