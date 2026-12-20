export const languages = [
 {id:'mr', name:'Marathi', native:'मराठी', region:'Maharashtra', greeting:'नमस्कार!', color:'#AD5023', bg:'#FCF7EB', border:'#E5C9A4'},
 {id:'gu', name:'Gujarati', native:'ગુજરાતી', region:'Gujarat', greeting:'કેમ છો?', color:'#A52D50', bg:'#FFF5F5', border:'#E8C3CC'},
 {id:'kn', name:'Kannada', native:'ಕನ್ನಡ', region:'Karnataka', greeting:'ನಮಸ್ಕಾರ!', color:'#38654D', bg:'#F5F8EF', border:'#C4D4B9'},
 {id:'ta', name:'Tamil', native:'தமிழ்', region:'Tamil Nadu', greeting:'வணக்கம்!', color:'#843C4C', bg:'#FFF8EE', border:'#E5C8AA'},
] as const;
export type Language = typeof languages[number];
