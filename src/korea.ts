import rows from './korea.tsv?raw'
import {regions} from './model'

const aliases:Record<string,string>={
  서울특별시:'서울시 Seoul ソウル',부산광역시:'부산시 Busan 釜山',대구광역시:'대구시 Daegu 大邱',
  인천광역시:'인천시 Incheon 仁川',대전광역시:'대전시 Daejeon 大田',울산광역시:'울산시 Ulsan 蔚山',
  경기도:'경기 Gyeonggi',강원특별자치도:'강원도 Gangwon',제주특별자치도:'제주도 Jeju 済州',
  전북특별자치도:'전라북도 Jeonbuk',세종특별자치시:'세종시 Sejong',충청남도:'충남',
  경상남도:'경남',충청북도:'충북',경상북도:'경북'
}
const normalize=(s:string)=>s.toLowerCase().replace(/[\s·.-]|제(?=\d)/g,'')
let index:ReturnType<typeof buildIndex>|undefined
function buildIndex(){
  return rows.trimEnd().split(/\r?\n/).map(line=>{
    const [code,province,area,town,,,lat,lon]=line.split('\t')
    const district=area===province?'':area.replace(/시(?=.+구$)/,'시 ')
    const path=[province,district,town].filter(Boolean)
    const name=path.at(-1)!
    const admin1=path.slice(0,-1).join(' ')
    const legacy=area==='서초구' && regions.includes(name)
    const city={code,name,admin1,country_code:'KR',latitude:Number(lat),longitude:Number(lon)}
    const alias=province==='전남광주통합특별시'
      ? area.endsWith('구')?'광주광역시 광주시 Gwangju':'전라남도 전남'
      : aliases[province]??''
    const local=normalize(district+town)
    const keys=[normalize(path.join('')),local,normalize(province+town),normalize(town.replace(/(본|\d+)동$/,'동')),
      ...alias.split(' ').map(a=>normalize(a)+local)]
    if(legacy)keys.push(normalize(name.replace('방배','Bangbae').replace('반포','Banpo').replace('서초','Seocho').replace('동','dong')))
    return {city,legacy,keys,depth:path.length}
  })
}
export function searchKorea(input:string){
  const query=normalize(input)
  if(!query)return []
  const words=input.trim().split(/\s+/).map(normalize)
  index??=buildIndex()
  return index.filter(({keys})=>keys.some(k=>k.includes(query)) || words.every(w=>keys.some(k=>k.includes(w))))
    .map(({city,legacy,depth})=>({
      label:[city.admin1,city.name].filter(Boolean).join(' · '),
      region:legacy?city.name:JSON.stringify(city),
      rank:normalize(city.name)===query?0:depth
    })).sort((a,b)=>a.rank-b.rank)
}
