export type Row = Record<string, string | number>
export interface Forecast {
  observed: Row[], hourly: Row[], land: Row | null, temperature: Row | null,
  mid_date: string, basis: string, updated: number, warning: string
}
export interface Snapshot { data: Forecast | null, message: string, config: string }
export const regions = ['방배3동','방배1동','방배2동','방배4동','반포4동','서초2동']
export function value(raw: unknown): number | null {
  if (raw == null || String(raw).trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) && n > -90 ? n : null
}
export function tone(pop: number | null) {
  return pop == null ? 'missing' : pop >= 70 ? 'high' : pop >= 30 ? 'medium' : 'low'
}
export function condition(pty: unknown, sky: unknown) {
  const rain: Record<string,string> = {'1':'비','2':'비/눈','3':'눈','4':'소나기','5':'빗방울','6':'빗방울/눈날림','7':'눈날림'}
  const clouds: Record<string,string> = {'1':'맑음','3':'구름많음','4':'흐림'}
  return rain[String(pty)] ?? clouds[String(sky)] ?? '정보 없음'
}
export function icon(text: string) {
  if (/눈/.test(text)) return '⛄'
  if (/비|빗방울|소나기/.test(text)) return '☂️'
  if (/구름|흐림/.test(text)) return '☁️'
  if (/맑/.test(text)) return '☀️'
  return '?'
}
const dayMs = 86400000
export function motion(text: string) {
  switch (icon(text)) {
    case '☀️': return 'sun'
    case '☁️': return 'cloud'
    case '☂️': return 'rain'
    case '⛄': return 'snow'
    default: return 'still'
  }
}
const stamp = (ms:number) => new Date(ms).toISOString().slice(0,10).replaceAll('-','')
function utcDay(key:string) {return Date.UTC(+key.slice(0,4),+key.slice(4,6)-1,+key.slice(6,8))}
export function outlook(data:Forecast | null, clock=Date.now()) {
  const kst=clock+9*3600000
  const today=stamp(kst)
  const hour=new Date(kst).getUTCHours()
  const slots=new Map<string,Row>()
  for (const item of data?.hourly ?? []) {
    const key=String(item.fcstDate)+String(item.fcstTime).padStart(4,'0')
    const slot=slots.get(key) ?? {}
    slot[item.category]=item.fcstValue
    slots.set(key,slot)
  }
  const hours=Array.from({length:24},(_,i)=>{
    const time=kst+i*3600000
    const h=new Date(time).getUTCHours()
    const row=slots.get(stamp(time)+String(h).padStart(2,'0')+'00') ?? {}
    return {hour:h,temp:value(row.TMP),pop:value(row.POP),text:condition(row.PTY,row.SKY)}
  })
  const obs=Object.fromEntries((data?.observed ?? []).map(r=>[r.category,r.obsrValue]))
  const current=slots.get(today+String(hour).padStart(2,'0')+'00') ?? {}
  const temp=value(obs.T1H) ?? value(current.TMP)
  const wind=value(obs.WSD) ?? value(current.WSD)
  const humidity=value(obs.REH) ?? value(current.REH)
  const kph=(wind ?? 0)*3.6
  const feels=temp!=null && wind!=null && temp<=10 && kph>=4.8
    ? Math.round(13.12+0.6215*temp-11.37*kph**0.16+0.3965*temp*kph**0.16) : null
  const days=Array.from({length:7},(_,i)=>{
    const ms=kst+i*dayMs
    const date=stamp(ms)
    const offset=data ? (utcDay(date)-utcDay(data.mid_date))/dayMs : 0
    const subset=[...slots].filter(([key])=>key.startsWith(date)).sort(([a],[b])=>a.localeCompare(b))
    const part=(pm:boolean)=>{
      const half=subset.filter(([key])=>(+key.slice(8,10)>=12)===pm)
      const codes=half.map(([,r])=>condition(r.PTY,r.SKY)).filter(s=>s!=='정보 없음')
      const pops=half.map(([,r])=>value(r.POP)).filter(n=>n!=null)
      const suffix=offset+(pm?'Pm':'Am')
      const text=codes.find(s=>/[비눈소나기빗]/.test(s)) ?? codes[Math.floor(codes.length/2)] ?? String(data?.land?.['wf'+suffix] ?? data?.land?.['wf'+offset] ?? '정보 없음')
      const pop=pops.length ? Math.max(...pops) : value(data?.land?.['rnSt'+suffix] ?? data?.land?.['rnSt'+offset])
      return {text,pop}
    }
    const daily=(category:string,field:string)=>subset.map(([,r])=>value(r[category])).find(n=>n!=null) ?? value(data?.temperature?.[field+offset])
    return {date,weekday:'일월화수목금토'[new Date(ms).getUTCDay()],am:part(false),pm:part(true),min:daily('TMN','taMin'),max:daily('TMX','taMax')}
  })
  return {temp,wind,humidity,feels,text:condition(obs.PTY ?? current.PTY,current.SKY),pop:hours[0].pop,hours,days}
}
