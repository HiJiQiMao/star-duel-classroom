'use strict';
// Shared launcher for the offline classroom checks. chrome/msedge use the
// installed applications and other engines use Playwright's own browser.
const engines=require('playwright');
module.exports=(name,options={})=>{
 const launch={headless:true,...options};
 if(['firefox','webkit','chromium'].includes(name))return engines[name].launch(launch);
 return engines.chromium.launch({...launch,channel:name});
};
// Playwright's Windows WebKit rejects even a local file: navigation with its
// offline switch enabled. Deny HTTP(S) in the whole context in that engine.
// Each test also observes requests and fails if it sees a network attempt.
module.exports.context=async (browser,options)=>{
 const deny=options.offline&&browser.browserType().name()==='webkit';
 const context=await browser.newContext(deny?{...options,offline:false}:options);
 if(deny)await context.route(/^https?:/i,route=>route.abort('internetdisconnected'));
 return context;
};
module.exports.page=async (browser,options)=>(await module.exports.context(browser,options)).newPage();
