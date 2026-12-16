import test from 'node:test'
import assert from 'node:assert/strict'
import {outlook,icon,condition,tone,value} from '../src/model.ts'
const clock=Date.parse('2026-12-16T00:10:00+09:00')
const data={observed:[{category:'T1H',obsrValue:'-3'},{category:'PTY',obsrValue:'3'}],hourly:[],mid_date:'20261215',land:{wf5Am:'맑음',wf5Pm:'흐리고 비',rnSt5Am:0,rnSt5Pm:70},temperature:{taMin5:-4,taMax5:3},updated:0,basis:'',warning:''}
function field(category,fcstValue,fcstDate='20261216',fcstTime='0000'){return {category,fcstValue,fcstDate,fcstTime}}
test('Korean midnight yields seven consecutive local dates, including month rollover',()=>{
 const week=outlook(null,Date.parse('2026-12-31T15:00:00Z')).days
 assert.deepEqual(week.map(d=>d.date),Array.from({length:7},(_,i)=>'2027010'+(i+1)))
 assert.equal(week[0].weekday,'금')
})
test('missing values, zero rain and ring boundaries remain distinct',()=>{
 assert.deepEqual([null,0,29,30,69,70,100].map(tone),['missing','low','low','medium','medium','high','high'])
 for(const v of ['',null,'-99','-999','NaN'])assert.equal(value(v),null)
 assert.equal(value('0'),0)
})
test('observed snow overrides a clear short forecast; mixed rain and overnight remain readable',()=>{
 const forecast=outlook({...data,hourly:[field('POP','0'),field('SKY','1')]},clock)
 assert.equal(forecast.temp,-3);assert.equal(icon(forecast.text),'⛄');assert.equal(forecast.pop,0)
 assert.deepEqual(['맑음','흐림','흐리고 비','비/눈','정보 없음'].map(icon),['☀️','☁️','☂️','⛄','?'])
 assert.equal(condition(4,1),'소나기');assert.equal(forecast.hours.length,24)
})
test('mid forecast uses its issuance date, preserving AM/PM and short values',()=>{
 const forecast=outlook({...data,hourly:[field('TMN','-5','20261220','0600')]},clock)
 const day=forecast.days[4]
 assert.deepEqual(day.am,{text:'맑음',pop:0});assert.deepEqual(day.pm,{text:'흐리고 비',pop:70})
 assert.equal(day.min,-5);assert.equal(day.max,3)
})
test('no-key view still renders today through day seven with explicit gaps',()=>{
 const view=outlook(null,clock);assert.equal(view.days.length,7);assert.equal(view.pop,null)
 assert.ok(view.days.every(d=>d.min===null && d.am.text==='정보 없음'))
})
test('New York forecast keeps both fall-back hours and seven local dates',()=>{
 const start=Date.parse('2026-11-01T04:00:00Z')/1000
 const times=Array.from({length:192},(_,i)=>start+i*3600)
 const series=(n)=>times.map(()=>n)
 const forecast={global:{timezone:'America/New_York',current:{temperature_2m:0,weather_code:61},hourly:{time:times,temperature_2m:series(0),weather_code:series(61),precipitation_probability:series(0)},daily:{time:times.filter((_,i)=>i%24===0),temperature_2m_min:[1,2,3,4,5,6,7,8],temperature_2m_max:[8,9,10,11,12,13,14,15]}}}
 const view=outlook(forecast,(start+3600)*1000)
 assert.deepEqual(view.hours.slice(0,3).map(h=>h.hour),[1,1,2])
 assert.equal(view.hours.length,24);assert.equal(view.temp,0);assert.equal(view.text,'비')
 assert.deepEqual(view.days.map(d=>d.min),[1,2,3,4,5,6,7])
 assert.equal(view.days[6].date,'20261107')
})
