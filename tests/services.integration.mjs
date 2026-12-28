// Test the actual service functions against local Auth and Firestore.
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {GoogleAuthProvider,signInWithCredential,signOut} from 'firebase/auth';
import {doc,getDoc,collection,getDocs} from 'firebase/firestore';
process.env.VITE_FIREBASE_CONFIG=JSON.stringify({apiKey:'demo-key',authDomain:'demo-artabon.firebaseapp.com',projectId:'demo-artabon',appId:'1:123:web:demo'});
process.env.VITE_USE_EMULATORS='true';
const server=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
try{
 const {auth,db}=await server.ssrLoadModule('/src/lib/firebase.ts');
 const svc=await server.ssrLoadModule('/src/lib/gameService.ts');
 const hostLogin=()=>signInWithCredential(auth,GoogleAuthProvider.credential(JSON.stringify({sub:'host-service-test',email:'host-service@example.test',email_verified:true,name:'Host Service'})));
 await hostLogin();
 const code=await svc.createGameRoom({title:'اختبار أرطبون',categories:['general'],questionCount:0,timerSeconds:0,allowLateJoin:true});
 const gameRef=doc(db,'games',code);
 const game=async()=> (await getDoc(gameRef)).data();
 assert.equal((await game()).status,'waiting');
 const q1=await svc.addQuestionToRoom(code,{text:'كم عدد أيام الأسبوع؟',category:'general',options:['خمسة','ستة','سبعة','ثمانية'],correctIndex:2,explanation:'سبعة أيام'},0);
 const q2=await svc.addQuestionToRoom(code,{text:'ما عاصمة الكويت؟',category:'general',options:[],correctIndex:-1,correctText:'الكويت',explanation:''},1);
 assert.equal((await game()).totalQuestions,2);
 await signOut(auth);
 await svc.joinGameRoom(code,'مشارك','emerald');
 await signOut(auth);await hostLogin();
 await svc.startOrNextQuestion(code,0,q1);
 // Use a separate participant Auth session via preserving the original emulator anonymous token
 // (anonymous identity cannot be recreated after logout, so use a fresh guest for the remainder).
 await signOut(auth);
 const p2=await svc.joinGameRoom(code,'مشارك ثان','navy');
 await svc.submitAnswer(code,1,q1,p2.participantId,2);
 await assert.rejects(svc.submitAnswer(code,1,q1,p2.participantId,1));
 // Switch to the verified host to reveal and award points.
 await signOut(auth);await hostLogin();
 let participants=(await getDocs(collection(db,'games',code,'participants'))).docs.map(d=>d.data());
 await svc.revealAndGradeQuestion(await game(),participants);
 assert.equal((await getDoc(doc(db,'games',code,'participants',p2.participantId))).data().score,1);
 await svc.startOrNextQuestion(code,1,q2);
 await signOut(auth);
 const p3=await svc.joinGameRoom(code,'مشارك ثالث','gold');
 await svc.submitAnswer(code,1,q2,p3.participantId,-1,'الكُويت');
 await signOut(auth);await hostLogin();
 participants=(await getDocs(collection(db,'games',code,'participants'))).docs.map(d=>d.data());
 await svc.revealAndGradeQuestion(await game(),participants);
 assert.equal((await getDoc(doc(db,'games',code,'participants',p3.participantId))).data().score,1);
 assert.equal((await game()).lastRoundCorrectCount,1);
 await svc.finishGame(code);assert.equal((await game()).status,'finished');
 participants=(await getDocs(collection(db,'games',code,'participants'))).docs.map(d=>d.data());
 await svc.replayGame(await game(),participants);assert.equal((await game()).roundNumber,2);
 assert.ok((await getDocs(collection(db,'games',code,'participants'))).docs.every(d=>d.data().score===0));
 await svc.deleteGameRoom(code);assert.equal((await getDoc(gameRef)).exists(),false);
 console.log('PASS actual game services: create, manual questions, join, start, MC answer +1, text answer +1, replay and delete.');
}finally{await server.close();}
process.exit(0);
