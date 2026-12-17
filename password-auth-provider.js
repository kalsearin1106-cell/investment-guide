// Server-only: credentials and upstream access tokens never enter browser responses.
const fail=(status,message)=>Object.assign(new Error(message),{status});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createPasswordAuthProvider({env=process.env,fetcher=fetch}={}){
 const origin=env.SUPABASE_URL?.trim(),key=(env.SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_ANON_KEY||env.SUPABASE_SECRET_KEY)?.trim();
 if(!origin||!key)return null;
 const base=new URL(origin);if(base.protocol!=='https:'||!base.hostname.endsWith('.supabase.co')||base.pathname!=='/'||base.username||base.password||base.search||base.hash)throw fail(503,'이메일 로그인 연결 설정을 확인해 주세요.');
 const demoId=(env.DEMO_LOGIN_ID||'test1').trim().toLowerCase(),demoEmail=(env.DEMO_LOGIN_EMAIL||'test1@accounts.my-finance-supporter.invalid').trim().toLowerCase();
 const username=value=>{if(typeof value!=='string'||!/^[a-z0-9][a-z0-9_]{2,23}$/i.test(value.trim()))throw fail(400,'아이디는 영문·숫자·밑줄 3~24자로 입력해 주세요.');return value.trim().toLowerCase();};
 const emailFor=id=>id===demoId?demoEmail:id+'@accounts.my-finance-supporter.invalid';
 const secret=env.SUPABASE_SECRET_KEY?.trim();
 async function call(path,{method='GET',data,token,admin=false}={}){
  if(admin&&!secret)throw fail(503,'시연 계정 관리가 아직 설정되지 않았습니다.');
  let response;try{response=await fetcher(new URL('/auth/v1/'+path,base),{method,headers:{apikey:admin?secret:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(12000)});}catch{throw fail(503,'이메일 인증 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.');}
  const result=await response.json().catch(()=>null);
  if(!response.ok){if(admin&&response.status===404)return null;throw fail(response.status===429?429:response.status>=500?503:admin?409:401,response.status===429?'로그인 요청이 많습니다. 잠시 후 다시 시도해 주세요.':admin?'이미 사용 중인 아이디이거나 가입 요청을 완료하지 못했습니다. 다른 아이디로 시도하거나 로그인해 주세요.':'아이디·이메일 또는 비밀번호를 확인해 주세요.');}
  return result;
 }
 return {
  canProvision:!!secret,canRegister:!!secret,demoId,
  async signIn(identifier,password){
   if(typeof identifier!=='string'||identifier.length>320||typeof password!=='string'||!password||password.length>256)throw fail(400,'아이디·이메일과 비밀번호를 입력해 주세요.');
   const input=identifier.trim().toLowerCase(),isUsername=!input.includes('@'),email=isUsername?emailFor(username(input)):input;
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw fail(401,'아이디·이메일 또는 비밀번호를 확인해 주세요.');
   const session=await call('token?grant_type=password',{method:'POST',data:{email,password}});
   if(typeof session?.access_token!=='string'||session.access_token.length>16000)throw fail(401,'계정 인증을 확인하지 못했습니다.');
   const identity=await call('user',{token:session.access_token});
   if(!uuid.test(identity?.id)||typeof identity.email!=='string'||identity.email.toLowerCase()!==email||!Number.isFinite(Date.parse(identity.email_confirmed_at)))throw fail(401,'인증이 완료된 이메일 계정을 이용해 주세요.');
   // No email-based linking: verified provider identity determines the application account.
   if(identity.factors?.some(f=>f.status==='verified'))throw fail(401,'추가 인증이 필요한 계정입니다. 이 로그인 방식에서는 아직 지원하지 않습니다.');
   return {user:{id:'supabase:'+identity.id,email:identity.email,name:isUsername?input:identity.email.split('@')[0],provider:'password',...(isUsername?{loginId:input}:{})},expiresAt:Date.now()+Math.min(3600,Math.max(60,Number(session.expires_in)||3600))*1000};
  },
  async register(identifier,password){
   const id=username(identifier);
   if(typeof password!=='string'||password.length<8||password.length>128)throw fail(400,'비밀번호는 8~128자로 설정해 주세요.');
   const created=await call('admin/users',{method:'POST',admin:true,data:{email:emailFor(id),password,email_confirm:true,user_metadata:{display_name:id}}});
   if(!uuid.test(created?.id)||created.email?.toLowerCase()!==emailFor(id)||!Number.isFinite(Date.parse(created.email_confirmed_at)))throw fail(503,'가입 결과를 확인하지 못했습니다. 다시 로그인해 주세요.');
   return {user:{id:'supabase:'+created.id,email:created.email,name:id,provider:'password',loginId:id},expiresAt:Date.now()+3600000};
  },
  async provision(loginId,password){
   if(loginId!==demoId||!/^[a-z][a-z0-9_-]{2,30}$/.test(loginId))throw fail(400,'준비된 시연용 아이디만 생성할 수 있습니다.');
   if(typeof password!=='string'||password.length<12||password.length>128)throw fail(400,'시연 계정 비밀번호는 12~128자로 직접 설정해 주세요.');
   const result=await call('admin/users',{method:'POST',admin:true,data:{email:demoEmail,password,email_confirm:true,user_metadata:{display_name:demoId}}});
   if(!uuid.test(result?.id))throw fail(503,'시연 계정 생성 결과를 확인하지 못했습니다.');
   return {created:true,loginId:demoId};
  },
  async removeIdentity(id){if(!id?.startsWith('supabase:'))return;const native=id.slice(9);if(!uuid.test(native))throw fail(400,'인증 계정 식별자가 올바르지 않습니다.');await call('admin/users/'+native,{method:'DELETE',admin:true,data:{should_soft_delete:false}});}
 };
}
