import { useId } from "react";

export default function GuideBot({busy,ready}) {
  const id = useId().replace(/[^a-z0-9]/gi,"");
  const fill = name => "url(#"+id+name+")";
  return <svg className="guide-bot" viewBox="0 0 280 228" aria-hidden="true">
    <defs>
      <radialGradient id={id+"shell"} cx=".35" cy=".22" r=".85">
        <stop stopColor="#fff"/><stop offset=".55" stopColor="#f8fbff"/>
        <stop offset=".86" stopColor="#bccde9"/><stop offset="1" stopColor="#869bc7"/>
      </radialGradient>
      <linearGradient id={id+"blue"} x2=".35" y2="1">
        <stop stopColor="#8fabff"/><stop offset=".44" stopColor="#365ffb"/><stop offset="1" stopColor="#142d96"/>
      </linearGradient>
      <linearGradient id={id+"glass"} x2=".25" y2="1">
        <stop stopColor="#435985"/><stop offset=".4" stopColor="#162849"/><stop offset="1" stopColor="#071126"/>
      </linearGradient>
      <radialGradient id={id+"shadow"}><stop stopColor="#1a4abb" stopOpacity=".35"/><stop offset="1" stopColor="#3d61c6" stopOpacity="0"/></radialGradient>
      <linearGradient id={id+"orange"} x2=".7" y2="1"><stop stopColor="#ffba60"/><stop offset=".55" stopColor="#ff772e"/><stop offset="1" stopColor="#ec4515"/></linearGradient>
    </defs>
    <ellipse cx="128" cy="207" rx="79" ry="13" fill={fill("shadow")}/>
    <g className="bot-orbit" fill="none" stroke="#7294ec" strokeWidth="1.3">
      <ellipse cx="127" cy="200" rx="103" ry="18" strokeDasharray="4 6"/>
      <ellipse cx="127" cy="200" rx="72" ry="11"/>
    </g>
    <g className="bot-float">
      <path d="M86 133Q61 129 53 163T75 178L97 151" fill={fill("shell")} stroke="#a7bee6"/>
      <path d="M79 132Q74 185 118 192Q165 198 170 131Z" fill={fill("blue")}/>
      <path d="M79 129Q76 173 113 184Q156 198 171 130Z" fill={fill("shell")}/>
      <path d="M113 153l6 12 6-10 6 10 7-12" stroke="#345eea" strokeWidth="4" fill="none" strokeLinejoin="round" strokeLinecap="round"/>
      <g className="bot-head">
        <path d="M94 46L83 20" stroke="#2b4abe" strokeWidth="5"/>
        <circle cx="82" cy="18" r="9" fill={fill("orange")}/><circle cx="80" cy="15" r="3" fill="#ffe5c3"/>
        <rect x="178" y="66" width="30" height="45" rx="15" fill={fill("blue")}/>
        <rect x="47" y="35" width="150" height="107" rx="48" fill={fill("shell")} stroke="#adc3ea"/>
        <rect x="37" y="66" width="35" height="47" rx="17" fill={fill("blue")}/>
        <ellipse cx="49" cy="89" rx="6" ry="13" fill="#89caff"/>
        <rect x="77" y="51" width="113" height="74" rx="33" fill="#869ecb"/>
        <rect x="79" y="54" width="110" height="69" rx="31" fill={fill("glass")}/>
        <path d="M88 77Q98 51 150 61Q114 64 88 77" fill="white" opacity=".24"/>
        <g className="bot-eyes" fill="#80f5ff" stroke="#80f5ff" strokeWidth="6" strokeLinecap="round">
          {ready ? <path d="M105 88q8-16 16 0m32 0q8-16 16 0" fill="none"/> : <>
            <rect x="109" y="75" width="6" height="16" rx="3"/><rect x="157" y="75" width="6" height="16" rx="3"/>
          </>}
        </g>
        {busy ? <path className="bot-scan" d="M92 100H178" stroke="#72f8ff" strokeWidth="3"/> :
          <path d="M129 99q8 10 17 0" fill="none" stroke="#80f5ff" strokeWidth="3.5" strokeLinecap="round"/>}
      </g>
      <g className="bot-hand">
        <path d="M170 130q19-5 34-13q26-10 19 12q-9 25-44 27q-16-4-9-26" fill={fill("shell")} stroke="#aec1e4"/>
        <g className="bot-pin">
          <path d="M223 107C215 98 199 83 199 69a24 24 0 0 1 48 0c0 14-16 29-24 38Z" fill={fill("orange")}/>
          <circle cx="223" cy="69" r="12" fill="white"/>
          {ready && <path d="M217 69l4 4 8-9" stroke="#e9591c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none"/>}
        </g>
      </g>
    </g>
  </svg>;
}
