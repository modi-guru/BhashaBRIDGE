"use client";
import {useState} from 'react';
import {House,Bus,MessagesSquare,ShoppingBag,HeartPulse} from 'lucide-react';
import type {Language} from '../../config/languages';
const scenarios=[
{id:'renting',name:'Renting',Icon:House,roles:['Landlord','Property broker']},
{id:'travel',name:'Travel',Icon:Bus,roles:['Bus conductor','Auto driver','Cab driver']},
{id:'locals',name:'Local talk',Icon:MessagesSquare,roles:['Local resident']},
{id:'shopping',name:'Shopping',Icon:ShoppingBag,roles:['Grocery shopkeeper','Medical store staff','Electronics salesperson']},
{id:'emergencies',name:'Emergencies',Icon:HeartPulse,roles:['Hospital receptionist','Police officer','Helpful local']}
];
export default function RegionalPreview({language}:{language:Language}){
const [selected,setSelected]=useState(''); const [role,setRole]=useState('');
const scenario=scenarios.find(s=>s.id===selected);
return <section className="bb-practice"><h2>Choose your practice scenario</h2><div className="bb-scenarios">{scenarios.map(({id,name,Icon,roles})=><button type="button" key={id} aria-pressed={selected===id} className="bb-scenario" onClick={()=>{setSelected(id);setRole(roles[0]);}}><Icon size={28}/><span>{name}</span></button>)}</div>{scenario&&<div className="role-panel"><h3>Choose your conversation partner</h3><div className="role-options">{scenario.roles.map(r=><button type="button" key={r} aria-pressed={role===r} className={`role-button ${role===r?'active':''}`} onClick={()=>setRole(r)}>{r}</button>)}</div><button className="primary-button" disabled>Start conversation</button><p className="bb-note">{language.name} voice conversations are not enabled yet. You can explore scenarios and roles.</p></div>}</section>;
}
