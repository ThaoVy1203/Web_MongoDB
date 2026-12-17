import test from "node:test";
import assert from "node:assert/strict";
import { addressKey, candidate, parseFeed, fetchFeed, day } from "../src/services/warrantyFeed.js";
import { classify, ingest, runFeed, sources } from "../src/services/warrantyCrawler.js";
import { googleRatings, summarize, insights } from "../src/services/warrantyInsights.js";

const title = "Tôi đã đến bảo hành tại FPT Shop 12 Nguyễn Trãi, Hà Nội, nhân viên rất tốt";
const item = {title,link:"https://example.com/1?utm_source=xx",pubDate:new Date().toISOString()};
const source = {id:"forum",url:"https://example.com/feed",host:"example.com",ai:true};

test("stream RSS and Atom, refuse HTML, DTDs and oversized feeds",async()=>{
  const xml = '<rss><channel><item><title><![CDATA['+title+']]></title></item></channel></rss>';
  const [row]=await parseFeed(Array.from(Buffer.from(xml),byte=>Buffer.from([byte])));
  assert.equal(row.title,title);
  const atom='<feed><entry><link href="https://example.com/foo"/><summary>Đã sửa</summary></entry></feed>';
  assert.equal((await parseFeed(new Response(atom).body))[0].link,"https://example.com/foo");
  for(const bad of ["<html/>","<!DOCTYPE rss><rss/>","<rss>"+"z".repeat(1500001)+"</rss>"]) {
    await assert.rejects(parseFeed(new Response(bad).body));
  }
});

test("only one brand, full street and city can match a branch",()=>{
  const row=candidate(item,source);
  assert.equal(row.url,"https://example.com/1");
  assert.equal(row.branch,addressKey("12 Đường Nguyễn Trãi","Thành phố Hà Nội"));
  assert.notEqual(row.branch,addressKey("12 Nguyễn Trãi","Hải Phòng"));
  assert.equal(candidate({...item,title:title.split(",")[0]},source).branch,"");
  assert.equal(candidate({...item,title:title+" ở FPT Shop 88 Nguyễn Trãi, Hà Nội"},source).branch,"");
  for (const invalid of [{link:"javascript:alert(1)"},{pubDate:"bad"},{pubDate:new Date(Date.now()-370*day)},
    {title:title+" CellphoneS"},{title:title+" trả góp"},{title:"FPT Shop mua điện thoại hôm nay"}]) {
    assert.equal(candidate({...item,...invalid},source),undefined);
  }
  assert.equal(candidate({...item,title:"Khách hàng phản ánh bảo hành tại Phong Vũ chậm trễ"},{news:true}).branch,"");
  const indexed = candidate({...item,title:"Mình thất vọng vì bảo hành tại Điện Máy Xanh - Facebook"},{news:true});
  assert.equal(indexed.channel,"Facebook");
  assert.equal(indexed.branch,"");
  assert.equal(candidate({...item,title:"Khách hàng phản ánh chính sách bảo hành sản phẩm - FPT Shop"},{news:true}),undefined);
});

test("conditional HTTP, no redirects and retry-after",async()=>{
  const res=await fetchFeed(source,{etag:"abc"},async(_,opts)=>{
    assert.equal(opts.headers["If-None-Match"],"abc");
    assert.equal(opts.redirect,"error");
    return new Response(null,{status:304});
  });
  assert.ok(res.unchanged);
  await assert.rejects(fetchFeed(source,{},async()=>new Response(null,{status:429,headers:{"Retry-After":"500"}})),e=>e.retry===500000);
});

test("do not trust model output or assign a model-generated address",async()=>{
  await assert.rejects(classify([item],async()=>({items:[]})));
  await assert.rejects(classify([item],async()=>({items:[{id:0,label:"unknown",topic:"other"}]})));
  assert.deepEqual(await classify([item],async()=>({items:[{id:0,label:"negative",topic:"parts",branch:"fake"}]})),[{label:"negative",topic:"parts"}]);
  assert.throws(()=>sources({WARRANTY_FEEDS:'[{"provider":"FPT Shop","url":"file:///feed"}]'}));
});

test("deduplicate before AI, cap batches, never persist raw text, author or model prose",async()=>{
  const records=[];
  const posts={find:()=>({toArray:async()=>records}),bulkWrite:async ops=>{
    for(const op of ops) records.push(op.updateOne.update.$setOnInsert);
    return {upsertedCount:ops.length};
  }};
  const rows = Array.from({length:10},(_,i)=>({...item,title:title+" bài "+i,link:"https://example.org/"+i}));
  let calls=0;
  const model=async batch=>{
    calls++;
    assert.ok(batch.length<=8);
    return batch.map(()=>({label:"positive",topic:"speed"}));
  };
  assert.equal((await ingest(posts,source,[...rows,{...rows[0],link:"https://another.org/"}],model)).pending,true);
  await ingest(posts,source,rows,model);
  await ingest(posts,source,rows,model);
  assert.equal(calls,2);
  assert.equal(records.length,10);
  assert.ok(records.every(r=>!r.text && !r.title && r.label==="positive"));
});

test("lease contention does not fetch and 304 is a success",async()=>{
  const locked={collection:()=>({findOneAndUpdate:async()=>{throw Object.assign(Error(),{code:11000});}})};
  assert.equal(await runFeed(locked,source,()=>assert.fail()),undefined);
  const db={collection:()=>({findOneAndUpdate:async()=>({}),updateOne:async()=>{}})};
  const state=await runFeed(db,source,async()=>({unchanged:true}));
  assert.equal(state.failures,0);
  assert.ok(state.nextAt>new Date());
});

test("general links and ambiguous addresses do not affect branch scores",async()=>{
  const general={url:item.link,label:"negative",branch:""};
  const db={collection:()=>({find:q=>({maxTimeMS:()=>({toArray:async()=>[]}),sort:()=>({limit:()=>({maxTimeMS:()=>({toArray:async()=>q.branch.$in.includes("")?[general]:[]})})})})})};
  const data=await insights(db,"FPT Shop",[{id:"node123",street:"12 Nguyễn Trãi",city:"Hà Nội"}]);
  assert.equal(data.general.total,1);
  assert.equal(data.branches[0].total,0);
  assert.equal(summarize([{...general,label:"link"}]).total,0);
});

test("Places excludes unrelated chains and returns a link to the reviews",async()=>{
  const place={displayName:{text:"FPT Shop Hà Nội"},location:{latitude:21,longitude:105},rating:4.5,
    userRatingCount:20,googleMapsLinks:{reviewsUri:"https://maps.google.com/reviews"}};
  const data=await googleRatings({provider:"FPT Shop",lat:21,lng:105},async()=>Response.json({places:[
    place,{...place,displayName:{text:"FPT ShopABC"}},{...place,location:{latitude:11,longitude:105}}
  ]}));
  assert.equal(data.length,1);
  assert.equal(data[0].url,place.googleMapsLinks.reviewsUri);
});
