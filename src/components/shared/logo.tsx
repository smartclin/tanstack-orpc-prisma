import type React from "react";

import { appConfig } from "@/config/app.config";

import { cn } from "../../lib/utils";

export function LogoIcon(props: React.SVGProps<SVGSVGElement> & { className?: string }) {
  return (
    <svg
      {...props}
      fill='none'
      height='387'
      viewBox='0 0 378 387'
      width='378'
      xmlns='http://www.w3.org/2000/svg'
    >
      <title>Logo</title>
      <path
        d='M124.734 19.8461H284.111L166.937 247.808H7.56006L124.734 19.8461Z'
        fill='#EC4E02'
      />
      <path
        d='M131.714 268.935L86.3296 357.231H253.266L370.44 129.269H247.231L175.441 268.935H131.714Z'
        fill='#93370A'
      />
    </svg>
  );
}

export function LogoWordmark(props: React.ComponentProps<"div">) {
  return (
    <div
      {...props}
      className={cn("flex items-center gap-2 font-semibold text-lg", props.className)}
    >
      <svg
        className='relative top-0.5 size-8'
        fill='none'
        height='387'
        viewBox='0 0 378 387'
        width='378'
        xmlns='http://www.w3.org/2000/svg'
      >
        <title>Logo</title>
        <path
          d='M124.734 19.8461H284.111L166.937 247.808H7.56006L124.734 19.8461Z'
          fill='#EC4E02'
        />
        <path
          d='M131.714 268.935L86.3296 357.231H253.266L370.44 129.269H247.231L175.441 268.935H131.714Z'
          fill='#93370A'
        />
      </svg>
      {appConfig.site.shortName}
    </div>
  );
}
