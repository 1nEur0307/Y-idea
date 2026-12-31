async function cloudRequest(op,data){
 const response=await fetch('/api/read7',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 if(!response.ok)throw Error('链接已撤销或暂时不可用');return response.json()
}
