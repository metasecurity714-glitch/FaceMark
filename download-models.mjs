import fs from 'node:fs';
import path from 'node:path';
const base='https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/';
const files=[
'tiny_face_detector_model-weights_manifest.json','tiny_face_detector_model-shard1',
'face_landmark_68_model-weights_manifest.json','face_landmark_68_model-shard1',
'face_recognition_model-weights_manifest.json','face_recognition_model-shard1'
];
fs.mkdirSync('public/models',{recursive:true});
for(const file of files){
  const response=await fetch(base+file);
  if(!response.ok) throw new Error(`Model download failed: ${file} (${response.status})`);
  fs.writeFileSync(path.join('public/models',file),Buffer.from(await response.arrayBuffer()));
  console.log(`Downloaded ${file}`);
}
