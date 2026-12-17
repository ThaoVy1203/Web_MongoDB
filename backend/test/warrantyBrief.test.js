import test from "node:test";
import assert from "node:assert/strict";
import { evidence, briefId, writeBrief } from "../src/services/warrantyBrief.js";
import { sources } from "../src/services/warrantyCrawler.js";
import { candidate } from "../src/services/warrantyFeed.js";
import { summarize } from "../src/services/warrantyInsights.js";

test("official source domains are required for targeted discovery, including favorable accounts",()=>{
  const feeds = sources({});
  assert.equal(feeds.length,14);
  const feed=feeds.find(f=>f.site==="voz.vn" && f.expectedBrand==="fptshop");
  const item={title:"Tôi rất hài lòng sau khi đi bảo hành máy ở FPT Shop - VOZ",publisherUrl:"https://voz.vn",pubDate:new Date().toISOString(),link:"https://news.google.com/rss/a"};
  assert.equal(candidate(item,feed).channel,"VOZ");
  assert.equal(candidate({...item,publisherUrl:"https://voz.vn.example.com"},feed),undefined);
  assert.equal(candidate({...item,title:item.title.replace("FPT Shop","CellphoneS")},feed),undefined);
});

test("one channel does not crowd out the other and links are not votes",()=>{
  const row={channel:"Facebook",url:"https://example.org",label:"link",subject:"exchange"};
  const r=summarize([...Array(12).fill(row),{...row,channel:"VOZ"}]);
  assert.equal(r.links.length,7);
  assert.equal(r.total,0);
  assert.equal(r.facts.topics.exchange,13);
});

test("only counts leave the server, different scopes and new evidence invalidate summaries",async()=>{
  const rows=[{subject:"warranty",channel:"VOZ",label:"link",text:"private",url:"https://example.org"}];
  const data=evidence(rows);
  assert.notEqual(briefId(data,false),briefId(data,true));
  assert.notEqual(briefId(data,false),briefId(evidence(rows.concat(rows)),false));
  const sample={summary:"Chủ đề được đề cập là bảo hành.",questions:["Có cần đem hóa đơn không?","Thời gian xử lý dự kiến là bao lâu?"]};
  const result=await writeBrief(data,false,async(_,prompt)=>{
    assert.doesNotMatch(prompt,/private|example.org/);
    return sample;
  });
  assert.deepEqual(result,sample);
  assert.deepEqual(await writeBrief(data,false,async()=>({...sample,questions:[...sample.questions,"Cửa hàng có mở cuối tuần không?"]})),sample);
  await assert.rejects(writeBrief(data,false,async()=>({...sample,summary:"Được đánh giá 5 sao."})));
});
