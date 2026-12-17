import { useState } from "react";
import { apiClient } from "../api/client";
import { Modal } from "./common/Modal";
import "./warrantyAssistant.css";

import { readAssistantImage } from "../utils/assistantImage";
export function ReceiptImport({ onApply }) {
  const [image,setImage]=useState(""),[error,setError]=useState(""),[data,setData]=useState(null),[busy,setBusy]=useState(false),[consent,setConsent]=useState(false);
  return <section className="wa-import">
    <b>Điền nhanh từ ảnh chứng từ</b>
    <input aria-label="Ảnh chứng từ" type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={async e=>{
      setError("");setData(null);setImage("");const f=e.target.files[0];setConsent(false);
      if(f) {
        setBusy(true);
        try {setImage(await readAssistantImage(f));} catch(e) {setError(e.message);} finally {setBusy(false);}
      }
    }}/>
    {image && <><img className="wa-receipt" src={image} alt="Ảnh chứng từ để đối chiếu"/>
      <label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Tôi đồng ý gửi ảnh đến dịch vụ AI để đọc thông tin.</label>
      <button type="button" className="ops-outline" disabled={busy || !consent} onClick={async()=>{
        setBusy(true);setError("");try{setData((await apiClient.post("/assistant/extract",{image})).data.data);}catch(e){setError(e.message);}finally{setBusy(false);}
      }}>{busy?"Đang đọc ảnh…":"Đọc chứng từ"}</button></>}
    {error && <p role="alert">{error}</p>}
    {data && <div><b>Kiểm tra với ảnh gốc trước khi áp dụng</b>
      {Object.entries(data.fields).map(([key,value])=><label key={key}>{({productName:"Tên thiết bị",serialNumber:"Serial",purchaseDate:"Ngày mua",periodMonths:"Số tháng bảo hành",warrantyProvider:"Đơn vị bảo hành",customerName:"Chủ sở hữu",customerPhone:"Điện thoại"})[key]}
        <input value={value} onChange={e=>setData({...data,fields:{...data.fields,[key]:key==="periodMonths"?Number(e.target.value):e.target.value}})}/></label>)}
      {data.review.map((s,i)=><p key={i}>{s}</p>)}
      {!Object.keys(data.fields).length?<p>Không đọc được thông tin. Hãy thử ảnh rõ hơn.</p>:<button type="button" className="ops-primary" onClick={()=>{onApply(data.fields);setData(null);}}>Áp dụng vào form</button>}
    </div>}
  </section>;
}

export function PrepareWarranty({ record }) {
  const [open,setOpen]=useState(false);
  return <><button className="ops-outline" onClick={()=>setOpen(true)}>Chuẩn bị bảo hành ↗</button>
    {open && <Modal open onClose={()=>setOpen(false)} title="Chuẩn bị đi bảo hành" maxWidth="max-w-3xl">
      <Preparation record={record}/>
    </Modal>}</>;
}
function Preparation({ record }) {
  const [form,setForm]=useState({description:"",started:"",steps:"",tried:"",answers:""});
  const [images,setImages]=useState([]),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState(null),[copy,setCopy]=useState("");
  const summary = result?.summary ?? form.description;
  const content = ["BẢN CHUẨN BỊ BẢO HÀNH",record.productName,"Serial "+record.serialNumber,"Đơn vị "+record.warrantyProvider,"Hết hạn "+new Date(record.endDate).toLocaleDateString("vi-VN"),summary,...Object.entries(form).filter(([k])=>k!=="description").map(([k,v])=>({started:"Bắt đầu",steps:"Thao tác tái hiện",tried:"Đã thử",answers:"Thông tin bổ sung"})[k]+" — "+v)].join("\n\n");
  return <div className="wa-prepare">
    <p>{record.productName} · {record.serialNumber} · {record.warrantyProvider}</p>
    <p>Ghi lại tình trạng trên máy của bạn và mang theo chứng từ gốc. Có thể tạo bản in ngay hoặc nhờ AI viết rõ hơn.</p>
    {Object.entries(form).map(([key,value])=><label key={key}>{({description:"Tình trạng lỗi *",started:"Bắt đầu từ khi nào?",steps:"Các bước khiến lỗi xuất hiện",tried:"Những cách đã thử",answers:"Trả lời câu hỏi hoặc bổ sung"})[key]}
      <textarea maxLength={4000} value={value} onChange={e=>{setResult(null);setForm({...form,[key]:e.target.value});}}/></label>)}
    <label>Ảnh tình trạng lỗi, tối đa 2 ảnh
      <input type="file" disabled={busy} multiple accept="image/jpeg,image/png,image/webp" onChange={async e=>{
        const files = [...e.target.files];
        setImages([]);setError("");setBusy(true);setConsent(false);
        try {
          if(files.length>2)throw Error("Chọn tối đa 2 ảnh.");
          setImages(await Promise.all(files.map(file => readAssistantImage(file, files.length))));
        } catch(e){setError(e.message);} finally {setBusy(false);}
      }}/>
    </label>
    <div className="wa-photos">{images.map((src,i)=><img key={i} src={src} alt={"Ảnh lỗi "+(i+1)}/>)}</div>
    <label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Đồng ý gửi mô tả, ảnh lỗi, thông tin máy và đơn vị bảo hành đến AI.</label>
    <button className="ops-outline" disabled={!consent || busy || form.description.trim().length<10} onClick={async()=>{
      setBusy(true);setError("");try{setResult((await apiClient.post("/assistant/prepare",{...form,images,recordId:record._id,ai:true})).data.data);}catch(e){setError(e.message);}finally{setBusy(false);}
    }}>{busy?"Đang tổng hợp…":"Nhờ AI hoàn thiện"}</button>
    {error && <p role="alert">{error}</p>}
    {result && <section><h3>Bản nháp AI</h3><textarea aria-label="Sửa bản nháp AI" value={summary} onChange={e=>setResult({...result,summary:e.target.value})}/>{result.questions.map((q,i)=><p key={i}>{q}</p>)}</section>}
    <div className="wa-actions"><button className="ops-primary" disabled={form.description.trim().length<10} onClick={async()=>{try{await navigator.clipboard.writeText(content);setCopy("Đã sao chép");}catch{setCopy("Không truy cập được clipboard.");}}}>Sao chép bản tóm tắt</button>
      <button className="ops-outline" disabled={form.description.trim().length<10} onClick={()=>{
        const win=window.open("","_blank");if(!win){setError("Cho phép cửa sổ bật lên để in.");return;}
        win.document.title="Chuẩn bị bảo hành";
        const pre=win.document.createElement("pre");pre.style.cssText="white-space:pre-wrap;font:16px/1.6 Arial;padding:24px";pre.textContent=content;win.document.body.append(pre);
        images.forEach(src=>{const img=win.document.createElement("img");img.src=src;img.style.cssText="max-width:45%;margin:10px";win.document.body.append(img);});
        Promise.all([...win.document.images].map(i=>i.decode().catch(()=>{}))).then(()=>{win.focus();win.print();});
      }}>In / lưu PDF</button></div><p role="status">{copy}</p>
  </div>;
}
