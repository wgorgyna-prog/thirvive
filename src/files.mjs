import Papa from 'papaparse'
import * as XLSX from 'xlsx'
export async function parseFile(file,b){
 if(!file||file.size>1_500_000||!file.size)throw Error('file')
 let table
 if(/\.csv$/i.test(file.name)){
  const res=Papa.parse((await file.text()).replace(/^\uFEFF/,''),{skipEmptyLines:'greedy',delimiter:',',dynamicTyping:false})
  if(res.errors.length)throw Error('csv')
  table=res.data
 }else if(/\.xlsx?$/i.test(file.name)){
  const data=XLSX.read(await file.arrayBuffer(),{type:'array',cellFormula:true,sheetRows:252,sheets:0})
  const sh=data.Sheets[data.SheetNames[0]]
  if(!sh||Object.values(sh).some(c=>c?.f))throw Error('formula')
  if(XLSX.utils.decode_range(sh['!fullref']||sh['!ref']||'A1').e.r>250)throw Error('rows')
  table=XLSX.utils.sheet_to_json(sh,{header:1,raw:false,defval:'',blankrows:false})
 }else throw Error('file')
 return fromTable(table,b)
}
export function fromTable(table,b){
 const arabic=['المرجع','النوع','البيان','المبلغ','اليوم','الدليل']
 const keys=['id','kind','label','amount','day','source']
 const header=(table[0]||[]).map(x=>String(x).trim().toLowerCase())
 if(header.length!==6||header.some((v,i)=>v!==keys[i]&&v!==arabic[i]))throw Error('columns')
 const types={'فاتورة':'invoice','مورد':'bill','تحصيل':'receipt','مدفوعات':'operating','رواتب':'payroll','ضرائب':'tax'}
 return table.slice(1).map(r=>{
  if(r.length!==6||r.some(c=>/^\s*[=+@]/.test(String(c))))throw Error('fields')
  const v=Object.fromEntries(keys.map((k,i)=>[k,String(r[i]).trim()]))
  if(Object.hasOwn(types,v.kind))v.kind=types[v.kind]
  v.day=v.day.replace(/[٠-٩]/g,x=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(x)))
  return v
 })
}
