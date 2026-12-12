import { useId } from "react";

// A miniature campus skyline. The tower clock follows the viewer's local time.
export function Campus({ now }: { now: Date }) {
  const id = useId().replace(/:/g, "");
  const ref = (key: string) => "url(#" + id + key + ")";
  const tone = (light: number) => "hsl(var(--tone) 42% " + light + "%)";
  return (
    <svg
      className="campus"
      aria-hidden
      viewBox="0 0 700 300"
      preserveAspectRatio="xMaxYMax slice"
    >
      <defs>
        <linearGradient id={id + "sky"} x2="0" y2="1">
          <stop stopColor={tone(44)} />
          <stop offset=".34" stopColor="#ae89d8" />
          <stop offset=".62" stopColor="#ff9e88" />
          <stop offset=".85" stopColor="#ffda91" />
        </linearGradient>
        <linearGradient id={id + "veil"}>
          <stop stopColor={tone(19)} />
          <stop offset=".26" stopColor={tone(19)} stopOpacity=".84" />
          <stop offset=".68" stopColor={tone(19)} stopOpacity="0" />
        </linearGradient>
        <pattern
          id={id + "windows"}
          width="18"
          height="27"
          patternUnits="userSpaceOnUse"
        >
          <path d="M3 20V9a5 5 0 0110 0v11Z" fill="#ffbd87" />
          <path d="M8 4v16M3 11h10" stroke="#975675" strokeWidth="1.6" />
        </pattern>
        <g id={id + "tree"}>
          <path d="M0 5Q-23 -12 0 -94Q23 -12 0 5Z" />
          <path d="M0 -38V18" stroke="currentColor" strokeWidth="3" />
        </g>
        <g id={id + "wing"}>
          <path d="M0 0h142v70H0z" fill="#524476" />
          <path d="M-9 0l22-25h114l24 25z" fill="#332b57" />
          <path d="M13 -25h114" stroke="#ffa681" strokeWidth="3" />
          <path d="M6 2h130v55H6z" fill={ref("windows")} />
          <path d="M0 26h142" stroke="#8c6281" strokeWidth="3" />
        </g>
      </defs>
      <path fill={ref("sky")} d="M0 0h700v300H0z" />
      {Array.from({ length: 32 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 139) % 694}
          cy={8 + ((i * i * 19) % 97)}
          r={i % 4 === 0 ? 1.45 : 0.8}
          fill="white"
          opacity=".66"
        />
      ))}
      <circle cx="453" cy="156" r="96" fill="#ffd499" opacity=".12" />
      <circle cx="453" cy="156" r="74" fill="#ffdc9e" opacity=".21" />
      <circle cx="453" cy="156" r="52" fill="#fff1bc" />
      <g className="cirrus" fill="#ffd5c5" opacity=".56">
        <path d="M246 120l72-8q27-17 49-2l66 9ZM543 94l65-7q28-20 58-2l84 9ZM357 167l53-5 30 5ZM269 66l42-5 33 5Z" />
      </g>
      <path
        d="M0 202L195 146 277 183 322 163 377 189 439 170 513 201 650 136 700 156V300H0"
        fill="#ae6b92"
      />
      <path
        d="M0 230Q122 145 262 200T494 204Q582 141 700 191V300H0"
        fill="#795993"
      />
      <g fill={tone(31)}>
        {Array.from({ length: 30 }, (_, i) => (
          <path
            key={i}
            d={`M${i * 25} 244v-${23 + ((i * 17) % 40)}h28v76h-28Z`}
          />
        ))}
      </g>
      <use href={"#" + id + "wing"} x="367" y="223" />
      <use href={"#" + id + "wing"} x="553" y="223" />
      <g transform="translate(531 0)">
        <path d="M-26 267V116h52v151" fill="#e98d76" />
        <path d="M-26 267V116H9v151" fill="#504071" />
        <path d="M-32 120l7-12 9-7L0 52l17 49 9 7 6 12Z" fill="#33294e" />
        <path d="M0 52l17 49 9 7H9Z" fill="#b16270" />
        <path d="M0 68V31" stroke="#372551" strokeWidth="2" />
        <path d="M1 32q12-5 26 2l-12 5 8 5-22-1Z" fill="#ffb782" />
        <path
          d="M-30 122h60M-30 169h60M-30 213h60"
          stroke="#ffa881"
          strokeWidth="5"
        />
        <circle
          cx="-8"
          cy="146"
          r="13"
          fill="#ffe0a5"
          stroke="#322b55"
          strokeWidth="3"
        />
        <g stroke="#34264e" strokeWidth="1.8" strokeLinecap="round">
          <path
            d="M-8 146v-9"
            transform={`rotate(${now.getMinutes() * 6} -8 146)`}
          />
          <path
            d="M-8 146v-6"
            transform={`rotate(${now.getHours() * 30 + now.getMinutes() / 2} -8 146)`}
          />
        </g>
        {[-21, -9, 3, 15].map((x) => (
          <path
            key={x}
            transform={`translate(${x} 181)`}
            d="M0 21V4a3 3 0 016 0v17Z"
            fill="#ffcb88"
          />
        ))}
        <path d="M-48 238l40-25 40 25Z" fill="#ffa982" />
        <path d="M-39 236l31-19 30 19Z" fill="#43345e" />
        <path d="M-44 239h72v32h-72" fill="#362c57" />
        {[-40, -27, -14, -1, 12].map((x) => (
          <rect key={x} x={x} y="239" width="6" height="32" fill="#de8878" />
        ))}
      </g>
      <g fill={tone(19)} color={tone(19)}>
        {[299, 333, 351, 381, 472, 596, 614, 661, 685, 699].map((x, i) => (
          <use
            key={x}
            href={"#" + id + "tree"}
            transform={`translate(${x} ${269 - (i % 3) * 7}) scale(${0.55 + ((i * 7) % 5) * 0.18})`}
          />
        ))}
      </g>
      <g
        className="flock"
        fill="none"
        stroke="#432e58"
        strokeWidth="2"
        strokeLinecap="round"
      >
        {[
          [390, 87],
          [415, 76],
          [436, 97],
          [619, 124],
        ].map(([x, y]) => (
          <path
            key={x}
            transform={`translate(${x} ${y})`}
            d="M0 0q6 0 8 5q2-6 9-6"
          />
        ))}
      </g>
      <path
        d="M0 202Q150 192 331 251Q414 279 493 262T700 268V300H0"
        fill={tone(21)}
      />
      <path d="M0 234Q220 191 349 267T700 241V300H0" fill={tone(14)} />
      <path fill={ref("veil")} d="M0 0h700v300H0Z" />
    </svg>
  );
}
