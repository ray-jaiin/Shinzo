'use strict';
// Run locally. Download only Gradle's published wrapper, verify before execution.
// Never copy .env.local, access the live server or submit to an app store.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {join} = path;
const env = process.env;
const win = process.platform === 'win32';
const hash = data => createHash('sha256').update(data).digest('hex');
const jar = join(__dirname,'gradle','wrapper','gradle-wrapper.jar');
const expected = '81a82aaea5abcc8ff68b3dfcb58b3c3c429378efd98e7433460610fecd7ae45f';
const wrapper = 'https://raw.githubusercontent.com/gradle/gradle/v8.13.0/gradle/wrapper/gradle-wrapper.jar';
const sdk = [env.ANDROID_HOME,env.ANDROID_SDK_ROOT,env.LOCALAPPDATA && join(env.LOCALAPPDATA,'Android','Sdk')]
  .find(x => x && fs.existsSync(join(x,'platforms','android-36','android.jar')) && fs.existsSync(join(x,'build-tools','35.0.0',win?'aapt2.exe':'aapt2')));
const bin = win?'java.exe':'java';
const javaHome = [env.JAVA_HOME,win && join(env.ProgramFiles || 'C:/Program Files','Android','Android Studio','jbr')]
  .find(x => x && fs.existsSync(join(x,'bin',bin)) && /^JAVA_VERSION="(1[7-9]|2[0-3])\./m.test(fs.readFileSync(join(x,'release'),'utf8')));
async function build(){
  if(!sdk || !javaHome){
    if(!sdk) console.error('In Android Studio > SDK Manager, install Android SDK Platform 36 and Android SDK Build-Tools 35.0.0. For a custom SDK folder, set ANDROID_HOME.');
    if(!javaHome) console.error('Install Android Studio with its bundled JDK or set JAVA_HOME to a JDK 17 or 21 folder.');
    throw Error('Android setup is incomplete. See android-pilot/README.md and try again.');
  }
  if(!fs.existsSync(jar)){
    console.log('Downloading the Gradle 8.13 wrapper...');
    const response = await fetch(wrapper,{signal:AbortSignal.timeout(60000),redirect:'error'});
    if(!response.ok) throw Error('Wrapper download failed. HTTP '+response.status);
    const body = Buffer.from(await response.arrayBuffer());
    if(hash(body)!==expected) throw Error('Unverified wrapper download. Stopped.');
    fs.writeFileSync(jar,body,{flag:'wx'});
  }
  if(hash(fs.readFileSync(jar))!==expected) throw Error('Unexpected Gradle wrapper. Stopped.');
  console.log('Building the private pilot. The first build needs a network connection.');
  execFileSync(join(javaHome,'bin',bin),['-classpath',jar,'org.gradle.wrapper.GradleWrapperMain','--no-daemon',':app:assembleDebug'],
    {cwd:__dirname,stdio:'inherit',env:{...env,JAVA_HOME:javaHome,ANDROID_HOME:sdk,ANDROID_SDK_ROOT:sdk}});
  const apk=join(__dirname,'app','build','outputs','apk','debug','app-debug.apk');
  const verifier=join(sdk,'build-tools','35.0.0','lib','apksigner.jar');
  execFileSync(join(javaHome,'bin',bin),['-jar',verifier,'verify',apk],{stdio:'inherit'});
  const out=join(__dirname,'AfterHours-Pilot.apk');
  fs.copyFileSync(apk,out);
  console.log('APK ready for owner testing only:',out);
  console.log('SHA256',hash(fs.readFileSync(out)));
}
build().catch(error=>{console.error('STOP —',error.message);process.exitCode=1});
