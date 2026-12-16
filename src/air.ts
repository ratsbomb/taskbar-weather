export interface Reading {value:number|null; status:string}
export interface Observation {station:string; timezone?:string; time:string; pm10:Reading; pm25:Reading}
export const airKey='air-quality-v1'
export interface AirState {observation:Observation|null; message:string; fetched:number}
export const emptyAir:AirState={observation:null,message:'',fetched:0}
const grades=['좋음','보통','나쁨','매우 나쁨']
export function readingGrade(reading?:Reading){
  return reading?.value!=null && grades.includes(reading.status)?reading.status:'미확인'
}
export function airGrade(state:AirState,now:number){
  if(!state.observation || state.message || now-state.fetched>30*60_000)return '미확인'
  const ranks=[state.observation.pm10,state.observation.pm25].map(p=>grades.indexOf(readingGrade(p)))
  return grades[Math.max(...ranks)] ?? '미확인'
}
export function readAir():AirState{
  try{return JSON.parse(localStorage.getItem(airKey) || 'null') ?? emptyAir}
  catch{return emptyAir}
}
