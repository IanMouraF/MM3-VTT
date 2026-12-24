export function sqlite(db){
 const insert=db.prepare('INSERT INTO rooms (id,version,body) VALUES (?,1,?)')
 const select=db.prepare('SELECT version,body FROM rooms WHERE id=?')
 const update=db.prepare('UPDATE rooms SET body=?, version=version+1 WHERE id=? AND version=?')
 return {
  create:(id,body)=>insert.run(id,body),
  read:id=>select.get(id),
  update:(id,version,body)=>update.run(body,id,version).changes===1
 }
}
