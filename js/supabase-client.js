(function(){
  const config = window.CORTIS_SUPABASE_CONFIG || {};
  const configured = /^https:\/\/[a-z0-9.-]+\.supabase\.co\/?$/i.test(config.url || '')
    && (config.publishableKey || '').length > 20;
  window.CORTIS_CONFIGURED = configured;
  window.CORTIS_AUTH = configured && window.supabase
    ? window.supabase.createClient(config.url, config.publishableKey, { auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:true } })
    : null;
  window.CORTIS_PROFILE = async function(user){
    const client=window.CORTIS_AUTH;
    if(!client || !user) return { error: new Error('Please sign in.') };
    const {data, error}=await client.from('profiles').select('id,username,favorite_character').eq('id',user.id).maybeSingle();
    return {data,error};
  };
})();
