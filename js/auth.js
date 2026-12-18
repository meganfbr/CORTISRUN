// Supabase Email Auth + verified profile onboarding.
(() => {
  const sb=window.CORTIS_AUTH;
  const $=id=>document.getElementById(id);
  const notice=(msg,kind='success')=>{const el=$('message');el.textContent=msg;el.className=kind;el.hidden=false};
  const usernameOK=name=>/^[A-Za-z0-9_]{3,20}$/.test(name);
  const localAuthUrl=()=>new URL('auth.html',location.href).origin + new URL('auth.html',location.href).pathname;
  let mode='register', recovery=false;
  let pendingEmail='', cooldownUntil=0, cooldownInterval=null;
  let signedUser=null;
  function setMode(next){mode=next;$('authForm').hidden=false;$('profileSetup').hidden=true;$('resetSection').hidden=true;$('verifySection').hidden=true;$('tabs').hidden=false;$('secondaryActions').hidden=false;$('heading').textContent=next==='register'?'JOIN THE RUN':next==='login'?'WELCOME BACK':'RESET PASSWORD';$('registerTab').classList.toggle('active',next==='register');$('loginTab').classList.toggle('active',next==='login');$('usernameField').hidden=next!=='register';$('forgotBtn').hidden=next!=='login';$('resendBtn').hidden=next==='login';$('password').autocomplete=next==='register'?'new-password':'current-password';$('submitBtn').textContent=next==='register'?'CREATE ACCOUNT →':'LOG IN →';$('message').hidden=true}
  function viewProfile(user){signedUser=user;$('tabs').hidden=true;$('authForm').hidden=true;$('secondaryActions').hidden=true;$('resetSection').hidden=true;$('verifySection').hidden=true;$('profileSetup').hidden=false;$('heading').textContent='CHOOSE YOUR HANDLE';$('profileName').value=user?.user_metadata?.runner_username||$('username').value||'';notice('Verified account! Save your public runner username to continue.');}
  function updateCooldown(){
    const seconds=Math.ceil((cooldownUntil-Date.now())/1000);
    const btn=$('verifyResendBtn');
    btn.disabled=seconds>0;
    btn.textContent=seconds>0?`RESEND AVAILABLE IN ${seconds}s`:'RESEND VERIFICATION EMAIL';
    $('verifyCooldown').textContent=seconds>0?'For account safety, email requests are temporarily limited.':'';
    if(seconds<=0&&cooldownInterval){clearInterval(cooldownInterval);cooldownInterval=null}
  }
  function startCooldown(seconds=60){
    cooldownUntil=Date.now()+seconds*1000;
    if(cooldownInterval)clearInterval(cooldownInterval);
    updateCooldown();cooldownInterval=setInterval(updateCooldown,1000);
  }
  function showVerify(email){
    pendingEmail=email;
    $('tabs').hidden=true;$('authForm').hidden=true;$('secondaryActions').hidden=true;
    $('profileSetup').hidden=true;$('resetSection').hidden=true;$('verifySection').hidden=false;
    $('heading').textContent='ALMOST THERE!';$('verifyAddress').textContent=email;
    $('message').hidden=true;updateCooldown();
  }
  async function resendTo(email){
    if(!sb){notice('Supabase is not configured.','error');return false}
    if(!email){notice('Enter your email address first.','error');return false}
    if(Date.now()<cooldownUntil){notice('Please wait before requesting another email.','error');return false}
    const btn=$('verifyResendBtn');btn.disabled=true;
    try{
      const {error}=await sb.auth.resend({type:'signup',email,options:{emailRedirectTo:localAuthUrl()}});
      if(error)throw error;
      startCooldown(60);
      notice('If the account is awaiting confirmation, a new email was requested. Check Inbox and Spam.');
      return true;
    }catch(err){notice(err.message||'Could not request a new email.','error');updateCooldown();return false}
  }
  $('verifyResendBtn').onclick=()=>resendTo(pendingEmail);
  $('verifyChangeEmail').onclick=()=>{const saved=pendingEmail;setMode('register');$('email').value=saved;notice('Enter the correct email and create the account using that address.','success')};
  $('verifyLoginBtn').onclick=()=>{const saved=pendingEmail;setMode('login');$('email').value=saved};
  async function handleSignedIn(user){signedUser=user;if(!user?.email_confirmed_at){notice('Confirm your email before playing. Check your inbox.','error');return}const {data,error}=await window.CORTIS_PROFILE(user);if(error){notice('Could not load player profile: '+error.message,'error');return}if(data){location.replace('character.html');return}viewProfile(user)}
  $('registerTab').onclick=()=>setMode('register');$('loginTab').onclick=()=>setMode('login');
  $('authForm').addEventListener('submit',async e=>{
    e.preventDefault();if(!sb){notice('Supabase is not configured. Add the public URL and publishable key to js/supabase-config.js.','error');return}
    const email=$('email').value.trim(),password=$('password').value,username=$('username').value.trim();
    if(mode==='register'&&!usernameOK(username)){notice('Username must be 3–20 letters, numbers, or underscores.','error');return}
    if(password.length<8){notice('Password must be at least 8 characters.','error');return}
    $('submitBtn').disabled=true;
    try{
      if(mode==='register'){
        const {error}=await sb.auth.signUp({email,password,options:{data:{runner_username:username},emailRedirectTo:localAuthUrl()}});
        if(error)throw error;
        showVerify(email);startCooldown(60);
      }else{
        const {data,error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;
        await handleSignedIn(data.user);
      }
    }catch(err){notice(err.message||'Authentication failed.','error')}finally{$('submitBtn').disabled=false}
  });
  $('profileForm').addEventListener('submit',async e=>{
    e.preventDefault();const username=$('profileName').value.trim();if(!usernameOK(username)){notice('Use 3–20 letters, numbers or underscores.','error');return}
    if(!sb||!signedUser){notice('Please log in again.','error');return}
    const {error}=await sb.from('profiles').insert({id:signedUser.id,username});
    if(error){notice(error.code==='23505'?'Username already taken. Please choose another.':error.message,'error');return}
    location.replace('character.html');
  });
  $('resendBtn').onclick=async()=>{const email=$('email').value.trim();if(await resendTo(email))showVerify(email)};
  $('forgotBtn').onclick=async()=>{if(!sb){notice('Supabase config missing.','error');return}const email=$('email').value.trim();if(!email){notice('Enter your email address first.','error');return}const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:localAuthUrl()+'?mode=reset'});notice(error?error.message:'If the address exists, a password reset email has been sent.',error?'error':'success')};
  function showRecovery(){recovery=true;$('tabs').hidden=true;$('authForm').hidden=true;$('secondaryActions').hidden=true;$('profileSetup').hidden=true;$('verifySection').hidden=true;$('resetSection').hidden=false;$('heading').textContent='RESET PASSWORD';notice('Enter a new password to secure your account.');}
  $('resetForm').onsubmit=async e=>{e.preventDefault();const password=$('newPassword').value;if(password.length<8){notice('Use at least 8 characters.','error');return}const {error}=await sb.auth.updateUser({password});if(error){notice(error.message,'error');return}await sb.auth.signOut();setMode('login');notice('Password updated. Please log in with the new password.');};
  async function init(){setMode(new URLSearchParams(location.search).get('mode')==='login'?'login':'register');if(!sb){notice('Setup needed: open js/supabase-config.js and paste only your project URL and publishable key.','error');return}
    sb.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY'){showRecovery()}});
    // getSession processes email confirmation callbacks from URL and restores browser login.
    const {data,error}=await sb.auth.getSession();if(error){notice(error.message,'error');return}
    if(location.search.includes('mode=reset')){showRecovery();return}
    if(data.session?.user){await handleSignedIn(data.session.user);return}
    if(location.hash.includes('error=')){notice('Email link failed or expired. Please request a new link.','error')}
  }
  init();
})();
