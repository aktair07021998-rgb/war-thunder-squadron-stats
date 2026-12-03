// Ordinary account permissions are independent of verified staff permissions.
const OwnerCore=(()=>{
 function check(){if(!AccessCore.can("manage-accounts")||AccountsCore.previewRole())throw Error("Доступно только владельцу.");}
 async function list(){check();const users=await AccountsCore.rpc("squadron_list_accounts");check();if(!Array.isArray(users))throw Error("Список аккаунтов недоступен.");return users.filter(u=>typeof u.user_id==="string"&&typeof u.nickname==="string"&&["member","owner"].includes(u.role)&&AccessCore.normalizeGrants(u.permissions)!==null);}
 async function save(user,permissions){check();if(!AccessCore.normalizeGrants(permissions))throw Error("Неверные разрешения.");await AccountsCore.rpc("squadron_set_permissions",{p_user:user,p_permissions:permissions});check();}
 return Object.freeze({init(){},list,save});
})();
