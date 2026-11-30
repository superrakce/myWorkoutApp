import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
function cloudStorage(){return {users:new Map(),next:1,reject:false}}
async function mockGoogle(page,cloud){
 await page.addInitScript(()=>{localStorage.setItem('form-locale','en');window.mockAccount='user_a';window.mockExpires=3600})
 await page.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:`window.google={accounts:{oauth2:{initTokenClient(options){return {requestAccessToken(){window.mockAuthRequests=(window.mockAuthRequests||0)+1;queueMicrotask(()=>options.callback({access_token:'mock-access-'+window.mockAccount,expires_in:window.mockExpires,scope:options.scope}))}}},revoke(token,callback){callback({})}}}}`}))
 await page.route('https://openidconnect.googleapis.com/v1/userinfo',async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,DELETE,OPTIONS','access-control-allow-headers':'authorization,content-type'}})
  const sub=route.request().headers().authorization.replace('Bearer mock-access-','')
  const status=await cloud.beforeUserInfo?.()
  if(status)return route.fulfill({status,json:{},headers:{'access-control-allow-origin':'*'}})
  return route.fulfill({json:{sub,name:sub==='user_a'?'User A':'User B',email:sub+'@example.test'},headers:{'access-control-allow-origin':'*'}})
 })
 await page.route('https://www.googleapis.com/**',async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,DELETE,OPTIONS','access-control-allow-headers':'authorization,content-type'}})
  const request=route.request(),url=new URL(request.url()),sub=(request.headers().authorization||'').replace('Bearer mock-access-','')
  const headers={'access-control-allow-origin':'*'}
  if(!cloud.users.has(sub))cloud.users.set(sub,new Map())
  const files=cloud.users.get(sub)
  await cloud.beforeDrive?.(request)
  if(cloud.reject)return route.fulfill({status:401,json:{error:{message:'expired'}},headers})
  if(request.method()==='POST'){
    const boundary=request.headers()['content-type'].split('boundary=')[1]
    const parts=request.postData().split('--'+boundary).filter(x=>x.includes('Content-Type:'))
    const parse=part=>JSON.parse(part.slice(part.indexOf('\r\n\r\n')+4).trim())
    const metadata=parse(parts[0]),event=parse(parts[1]),id='drive_'+cloud.next++,md5Checksum=id
    files.set(id,{metadata,event,md5Checksum})
    return route.fulfill({json:{id,md5Checksum},headers})
  }
  const id=url.pathname.split('/').at(-1)
  if(request.method()==='DELETE'){files.delete(id);return route.fulfill({status:204,headers})}
  if(url.searchParams.get('alt')==='media'){
    if(!files.has(id))return route.fulfill({status:404,json:{},headers})
    return route.fulfill({json:files.get(id).event,headers})
  }
  return route.fulfill({json:{files:[...files].map(([id,f])=>({id,name:f.metadata.name,md5Checksum:f.md5Checksum,size:String(JSON.stringify(f.event).length)}))},headers})
 })
}
async function login(page,account='user_a'){
 await page.goto('http://127.0.0.1:5173/#/settings')
 await page.evaluate(account=>{window.mockAccount=account},account)
 await page.getByRole('button',{name:/^(Sign in with Google|Switch account)$/}).click()
 await expect(page.getByText(account+'@example.test',{exact:true})).toBeVisible()
 await page.getByRole('button',{name:/^(Enable Google Drive sync|Reconnect Google Drive)$/}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Synced to your Drive')
}
async function addMeal(page,name){
 await page.goto('http://127.0.0.1:5173/#/nutrition');await page.getByRole('button',{name:'Log a meal',exact:true}).click()
 const dialog=page.getByRole('dialog');await dialog.getByLabel('Name',{exact:true}).fill(name)
 await dialog.getByLabel('Calories',{exact:true}).fill('120');await dialog.getByRole('button',{name:'Save',exact:true}).click()
 await expect(dialog).not.toBeVisible()
}
async function syncNow(page){
 await page.goto('http://127.0.0.1:5173/#/settings')
 const status=page.getByTestId('sync-status')
 await page.getByRole('button',{name:'Sync now',exact:true}).click()
 await expect(status).toHaveText('Synced to your Drive')
}
test('Google account isolation, Drive restore on a second device, and token-free backup',async({page,browser})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await addMeal(page,'Account A meal');await syncNow(page)
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export full backup',exact:true}).click()
 const backup=JSON.parse(await readFile(await (await download).path(),'utf8'))
 expect(backup.data.meals[0].name).toBe('Account A meal');expect(JSON.stringify(backup)).not.toContain('mock-access')
 await page.getByRole('button',{name:'Sign out',exact:true}).click()
 await page.goto('http://127.0.0.1:5173/#/nutrition');await expect(page.getByText('Account A meal',{exact:true})).toHaveCount(0)
 await login(page,'user_b');await page.goto('http://127.0.0.1:5173/#/nutrition');await expect(page.getByText('Account A meal',{exact:true})).toHaveCount(0)
 const other=await browser.newContext(),second=await other.newPage();await mockGoogle(second,cloud);await second.goto('http://127.0.0.1:5173/');await login(second)
 await second.goto('http://127.0.0.1:5173/#/nutrition');await expect(second.getByText('Account A meal',{exact:true})).toBeVisible()
 await other.close()
})
test('offline concurrent edits retain both versions and explicitly resolve on both devices',async({page,browser})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await addMeal(page,'Original meal');await syncNow(page)
 const other=await browser.newContext(),second=await other.newPage();await mockGoogle(second,cloud);await second.goto('http://127.0.0.1:5173/');await login(second)
 async function editMeal(p,name){await p.goto('http://127.0.0.1:5173/#/nutrition');await p.locator('.meal-row').getByRole('button',{name:'Edit',exact:true}).click();const dialog=p.getByRole('dialog');await dialog.getByLabel('Name',{exact:true}).fill(name);await dialog.getByRole('button',{name:'Save',exact:true}).click();await expect(dialog).not.toBeVisible()}
 await page.context().setOffline(true);await editMeal(page,'Offline version')
 await editMeal(second,'Other device version');await syncNow(second)
 await page.context().setOffline(false);await page.goto('http://127.0.0.1:5173/#/settings')
 await expect(page.getByTestId('sync-status')).toHaveText('Conflicts need review')
 await expect(page.getByText('Offline version',{exact:false})).toBeVisible()
 await page.locator('.sync-versions section').filter({hasText:'Other device version'}).getByRole('button',{name:'Use this version',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Synced to your Drive')
 await syncNow(second);await second.goto('http://127.0.0.1:5173/#/nutrition');await expect(second.getByText('Other device version',{exact:true})).toBeVisible()
 await other.close()
})
test('expired authorization keeps pending data until the same account reconnects',async({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await addMeal(page,'Kept after expiry');cloud.reject=true
 await page.goto('http://127.0.0.1:5173/#/settings');await page.getByRole('button',{name:'Sync now',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Google authorization required')
 cloud.reject=false
 await page.getByRole('button',{name:'Reconnect Google Drive',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Synced to your Drive')
 await page.reload();await login(page);await page.goto('http://127.0.0.1:5173/#/nutrition');await expect(page.getByText('Kept after expiry',{exact:true})).toBeVisible()
})

test('guest data imports only after preview, and cloud deletion requires explicit recovery',async({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/')
 await addMeal(page,'Guest meal')
 await login(page)
 await page.goto('http://127.0.0.1:5173/#/nutrition');await expect(page.getByText('Guest meal',{exact:true})).toHaveCount(0)
 await page.goto('http://127.0.0.1:5173/#/settings')
 await page.getByRole('button',{name:'Import local guest data',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Review local data import',exact:true})
 await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Import into this account',exact:true}).click()
 await expect(dialog).not.toBeVisible();await syncNow(page)
 expect(cloud.users.get('user_a').size).toBeGreaterThan(0)
 await page.getByText('Manage authorization and cloud data',{exact:true}).click()
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Revoke Google authorization',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Saved locally')
 await page.getByRole('button',{name:'Enable Google Drive sync',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Synced to your Drive')
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Permanently delete this app’s Drive copies',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Cloud copies deleted · local data kept')
 expect(cloud.users.get('user_a').size).toBe(0)
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Sync restored data',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Synced to your Drive')
 expect(cloud.users.get('user_a').size).toBeGreaterThan(0)
 await page.goto('http://127.0.0.1:5173/#/nutrition');await expect(page.getByText('Guest meal',{exact:true})).toBeVisible()
})
test('clearing this device keeps cloud data and permits a fresh restore',async({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await addMeal(page,'Cloud copy survives');await syncNow(page)
 const count=cloud.users.get('user_a').size
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Clear current local data',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Saved locally')
 expect(cloud.users.get('user_a').size).toBe(count)
 await page.getByRole('button',{name:'Enable Google Drive sync',exact:true}).click()
 await expect(page.getByTestId('sync-status')).toHaveText('Synced to your Drive')
 await page.goto('http://127.0.0.1:5173/#/nutrition');await expect(page.getByText('Cloud copy survives',{exact:true})).toBeVisible()
})
test('a mutated cloud revision is rejected without replacing local data',async({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await addMeal(page,'Verified local meal');await syncNow(page)
 const revision=[...cloud.users.get('user_a').values()].find(file=>file.event.key.startsWith('meals/'))
 revision.event.value.name='Untrusted overwritten revision';revision.md5Checksum='mutated'
 await page.getByRole('button',{name:'Sync now',exact:true}).click()
 await expect(page.getByRole('alert')).toContainText('Cloud data is damaged')
 await page.goto('http://127.0.0.1:5173/#/nutrition');await expect(page.getByText('Verified local meal',{exact:true})).toBeVisible()
 await expect(page.getByText('Untrusted overwritten revision',{exact:true})).toHaveCount(0)
})

test('exercise library changes sync across devices and remain isolated by Google account', async ({page,browser})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await page.goto('/#/exercises');await page.getByRole('button',{name:'Add exercise',exact:true}).click()
 let editor=page.getByRole('dialog',{name:'Exercise editor',exact:true})
 await editor.getByLabel('English name',{exact:true}).fill('Cloud custom row')
 await editor.getByLabel('Traditional Chinese name',{exact:true}).fill('雲端划船')
 await editor.getByRole('button',{name:'Save',exact:true}).click();await expect(editor).not.toBeVisible()
 await syncNow(page)
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await login(page,'user_b')
 await page.goto('/#/exercises');await expect(page.locator('.exercise-card').filter({hasText:'Cloud custom row'})).toHaveCount(0)
 const context=await browser.newContext(),second=await context.newPage()
 await mockGoogle(second,cloud);await second.goto('http://127.0.0.1:5173/');await login(second)
 await second.goto('http://127.0.0.1:5173/#/exercises')
 const card=second.locator('.exercise-card').filter({hasText:'Cloud custom row'})
 await expect(card).toBeVisible();await card.getByRole('button',{name:'Edit',exact:true}).click()
 editor=second.getByRole('dialog',{name:'Exercise editor',exact:true})
 await editor.getByLabel('English name',{exact:true}).fill('Cloud revised row')
 await editor.getByRole('button',{name:'Save',exact:true}).click();await expect(editor).not.toBeVisible()
 await syncNow(second)
 await page.goto('/#/settings');await page.getByRole('button',{name:'Sign out',exact:true}).click();await login(page)
 await page.goto('/#/exercises')
 await expect(page.locator('.exercise-card').filter({hasText:'Cloud revised row'})).toBeVisible()
 page.once('dialog',dialog=>dialog.accept())
 await page.locator('.exercise-card').filter({hasText:'Cloud revised row'}).getByRole('button',{name:'Delete',exact:true}).click()
 await expect(page.locator('.exercise-card').filter({hasText:'Cloud revised row'})).toHaveCount(0)
 await syncNow(page);await syncNow(second)
 await second.goto('http://127.0.0.1:5173/#/exercises');await expect(second.locator('.exercise-card').filter({hasText:'Cloud revised row'})).toHaveCount(0)
 await context.close()
})

test('refresh restores the account and valid Drive session without another sign-in', async ({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await addMeal(page,'Refresh keeps my meal');await syncNow(page)
 await page.reload()
 await expect(page.getByText('user_a@example.test',{exact:true})).toBeVisible()
 await expect(page.getByTestId('sync-status')).toHaveText('Synced to your Drive')
 expect(await page.evaluate(()=>window.mockAuthRequests||0)).toBe(0)
 await page.goto('/#/nutrition');await expect(page.getByText('Refresh keeps my meal',{exact:true})).toBeVisible()
 await page.goto('/#/settings')
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export full backup',exact:true}).click()
 const backup=JSON.parse(await readFile(await (await download).path(),'utf8'))
 expect(JSON.stringify(backup)).not.toContain('mock-access')
 await page.getByRole('button',{name:'Sign out',exact:true}).click()
 await page.reload()
 await expect(page.getByRole('button',{name:'Sign in with Google',exact:true})).toBeVisible()
 expect(await page.evaluate(()=>sessionStorage.getItem('form-google-authorization-v1'))).toBeNull()
 await login(page,'user_b');await page.reload()
 await expect(page.getByText('user_b@example.test',{exact:true})).toBeVisible()
 await page.goto('/#/nutrition');await expect(page.getByText('Refresh keeps my meal',{exact:true})).toHaveCount(0)
})
test('reopening Chrome recovers the local Google account even without its localStorage selection', async ({page,context})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await login(page)
 await addMeal(page,'Kept when the app closes');await syncNow(page)
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('form-remembered-account-v1')))).toEqual({sub:'user_a',name:'User A'})
 expect(await page.evaluate(async()=>{
  const {readDeviceAccount}=await import('/src/repositories/database.js')
  return readDeviceAccount()
 })).toEqual({sub:'user_a',name:'User A'})
 await page.evaluate(()=>localStorage.removeItem('form-remembered-account-v1'))
 await page.close()

 let requests=0
 cloud.beforeDrive=()=>{requests++}
 const reopened=await context.newPage();await mockGoogle(reopened,cloud)
 await reopened.goto('/#/settings')
 await expect(reopened.getByTestId('sync-status')).toHaveText('Google authorization required')
 await expect(reopened.getByRole('button',{name:'Sign out',exact:true})).toBeVisible()
 expect(await reopened.evaluate(()=>sessionStorage.getItem('form-google-authorization-v1'))).toBeNull()
 expect(await reopened.evaluate(()=>window.mockAuthRequests||0)).toBe(0)
 expect(requests).toBe(0)
 await reopened.goto('/#/nutrition')
 await expect(reopened.getByText('Kept when the app closes',{exact:true})).toBeVisible()

 await reopened.goto('/#/settings')
 await reopened.evaluate(()=>{window.mockAccount='user_b'})
 await reopened.getByRole('button',{name:'Reconnect Google Drive',exact:true}).click()
 await expect(reopened.getByRole('alert')).toContainText(/different Google account/i)
 expect(requests).toBe(0)
 await reopened.evaluate(()=>{window.mockAccount='user_a'})
 await reopened.getByRole('button',{name:'Reconnect Google Drive',exact:true}).click()
 await expect(reopened.getByTestId('sync-status')).toHaveText('Synced to your Drive')
 const signOut=reopened.getByRole('button',{name:'Sign out',exact:true})
 await signOut.click()
 await expect(reopened.getByRole('button',{name:'Sign in with Google',exact:true})).toBeVisible()
 await reopened.evaluate(()=>localStorage.removeItem('form-remembered-account-v1'))
 await reopened.close()

 const signedOut=await context.newPage();await mockGoogle(signedOut,cloud)
 await signedOut.goto('/#/settings')
 await expect(signedOut.getByRole('button',{name:'Sign in with Google',exact:true})).toBeVisible()
 await signedOut.goto('/#/nutrition')
 await expect(signedOut.getByText('Kept when the app closes',{exact:true})).toHaveCount(0)
})

test('expired authorization preserves the account and local data after refresh', async ({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await addMeal(page,'Expiry keeps my meal');await syncNow(page)
 await page.evaluate(()=>{const key='form-google-authorization-v1',value=JSON.parse(sessionStorage.getItem(key));value.expiresAt=Date.now()-1000;sessionStorage.setItem(key,JSON.stringify(value))})
 await page.reload()
 await expect(page.getByText('user_a@example.test',{exact:true})).toBeVisible()
 await expect(page.getByTestId('sync-status')).toHaveText('Google authorization required')
 await expect(page.getByRole('button',{name:'Sign in with Google',exact:true})).toHaveCount(0)
 await page.goto('/#/nutrition');await expect(page.getByText('Expiry keeps my meal',{exact:true})).toBeVisible()
})
test('restoration rejects a token from another account without sending Drive requests', async ({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await page.goto('/');await login(page)
 await addMeal(page,'Mismatch keeps my meal');await syncNow(page)
 await page.evaluate(()=>{const key='form-google-authorization-v1',value=JSON.parse(sessionStorage.getItem(key));value.token='mock-access-user_b';sessionStorage.setItem(key,JSON.stringify(value))})
 await page.reload()
 await expect(page.getByText('user_a@example.test',{exact:true})).toBeVisible()
 await expect(page.getByTestId('sync-status')).toHaveText('Google authorization required')
 expect(cloud.users.has('user_b')).toBe(false)
 await page.goto('/#/nutrition');await expect(page.getByText('Mismatch keeps my meal',{exact:true})).toBeVisible()
})

test('a rapid network reconnect restarts an interrupted session check', async ({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await login(page)
 let checks=0
 const firstCheck=Promise.withResolvers(),release=Promise.withResolvers()
 cloud.beforeUserInfo=async()=>{
  if(++checks===1){firstCheck.resolve();await release.promise;return 503}
 }
 try{
  await page.reload();await firstCheck.promise
  await expect(page.getByTestId('sync-status')).toHaveText('Restoring Google session')
  await page.context().setOffline(true)
  await expect(page.getByTestId('sync-status')).toHaveText('Offline · saved locally')
  await page.context().setOffline(false)
  await expect(page.getByTestId('sync-status')).toHaveText('Synced to your Drive',{timeout:5000})
  expect(checks).toBe(2)
  expect(await page.evaluate(()=>window.mockAuthRequests||0)).toBe(0)
 }finally{release.resolve()}
})

test('a temporary userinfo failure can be retried without Google consent', async ({page})=>{
 const cloud=cloudStorage();await mockGoogle(page,cloud);await login(page)
 cloud.beforeUserInfo=()=>503
 await page.reload()
 await expect(page.getByTestId('sync-status')).toHaveText('Sync failed · local data kept')
 await expect(page.getByText('user_a@example.test',{exact:true})).toBeVisible()
 cloud.beforeUserInfo=null
 await syncNow(page)
 expect(await page.evaluate(()=>window.mockAuthRequests||0)).toBe(0)
})

for(const action of ['Sign out','Switch account']){
 test(`${action} cancels a stalled sync and retains the previous account’s pending changes`, async ({page})=>{
  const cloud=cloudStorage();await mockGoogle(page,cloud);await login(page)
  await addMeal(page,'Pending account A meal')
  await page.goto('/#/settings')
  const started=Promise.withResolvers(),release=Promise.withResolvers()
  let requests=0
  cloud.beforeDrive=async()=>{
   if(++requests===1){started.resolve();await release.promise}
  }
  await page.getByRole('button',{name:'Sync now',exact:true}).click()
  await started.promise
  const status=page.getByTestId('sync-status')
  try{
   await expect(status).toHaveText('Syncing')
   await page.evaluate(()=>{window.mockAccount='user_b'})
   await page.getByRole('button',{name:action,exact:true}).click({timeout:5000})
   await expect(page.getByText('user_a@example.test',{exact:true})).toHaveCount(0)
   await expect(status).toHaveText('Saved locally')
   await page.reload()
   if(action==='Sign out')await expect(page.getByRole('button',{name:'Sign in with Google',exact:true})).toBeVisible()
   else await expect(page.getByText('user_b@example.test',{exact:true})).toBeVisible()
  }finally{release.resolve()}
  await page.goto('/#/nutrition')
  await expect(page.getByText('Pending account A meal',{exact:true})).toHaveCount(0)
  expect(requests).toBe(1)
  await login(page)
  await page.goto('/#/nutrition')
  await expect(page.getByText('Pending account A meal',{exact:true})).toBeVisible()
  expect([...cloud.users.get('user_a').values()].some(file=>file.event.value?.name==='Pending account A meal')).toBe(true)
 })
}
