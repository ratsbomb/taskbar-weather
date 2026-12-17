export interface Reading {value:number|null; status:string}
export interface Observation {station:string; timezone?:string; time:string; pm10:Reading; pm25:Reading}
export const airKey=(id:string)=>'air-quality-v2:'+id
export const airLifetime=60*60_000
export const refreshIntervalMs=30*60_000
export interface AirState {observation:Observation|null; message:string; fetched:number}
export const emptyAir:AirState={observation:null,message:'',fetched:0}
const grades=['좋음','보통','나쁨','매우 나쁨']
export function readingGrade(reading?:Reading){
  return reading?.value!=null && grades.includes(reading.status)?reading.status:'미확인'
}
export function visibleAir(state:AirState,now:number){
  const age=now-state.fetched
  return age>=0 && age<airLifetime ? state.observation : null
}
export function receivedAir(previous:AirState,observation:Observation,now:number):AirState{
  if(observation.pm10.value==null && observation.pm25.value==null){
    return {...previous,message:'측정값 없음'}
  }
  return {observation,message:'',fetched:now}
}
export function airGrade(state:AirState,now:number){
  const observation=visibleAir(state,now)
  if(!observation)return '미확인'
  const ranks=[observation.pm10,observation.pm25].map(p=>grades.indexOf(readingGrade(p)))
  return grades[Math.max(...ranks)] ?? '미확인'
}
export function readAir(id:string,region:string,allowLegacy=true):AirState{
  try{
    const saved=localStorage.getItem(airKey(id))
    const legacy=allowLegacy && !saved && localStorage.getItem('air-region')===region ? localStorage.getItem('air-quality-v1') : null
    return JSON.parse(saved || legacy || 'null') ?? emptyAir
  }
  catch{return emptyAir}
}
