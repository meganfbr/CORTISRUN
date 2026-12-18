// Runs before any Phaser gameplay code. Redirect if not verified/onboarded.
(async()=>{
 const sb=window.CORTIS_AUTH;
 if(!sb){location.replace('auth.html?setup=1');return}
 try{
   const {data:{user},error}=await sb.auth.getUser();
   if(error||!user||!user.email_confirmed_at){location.replace('auth.html');return}
   const {data:profile,error:profileError}=await window.CORTIS_PROFILE(user);
   if(profileError||!profile){location.replace('auth.html');return}
   const runnerScript=document.createElement('script');runnerScript.src='js/runner.js';
   runnerScript.onload=()=>{document.body.style.visibility='visible'};
   runnerScript.onerror=()=>{document.body.style.visibility='visible';alert('Could not load the game. Check your files.')};
   document.body.appendChild(runnerScript);
 }catch(e){location.replace('auth.html')}
})();
