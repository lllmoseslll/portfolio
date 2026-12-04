"use client";

/**
 * Moses Peter logo (R6, pinstripe) as a React component. No dependencies.
 *
 *   <MosesPeterLogo />                              the mark, still
 *   <MosesPeterLogo variant="lockup" />             the mark with the name, for the site header
 *   <MosesPeterLogo variant="lockup" animate />     plays the intro once when it mounts
 *   <MosesPeterLogo animate replayOnHover />        plays once, and again on hover
 *   <MosesPeterLogo animate="loop" />               keeps replaying (loaders, hero)
 *
 * Colours: the pillars and the name use the current text colour. The ball uses
 * --mp-ball (crane red #9E0C24 by default). On the dark theme set the text colour to
 * lime #E4FF00 and --mp-ball to paper #F3F7D4. Never put the red ball on black.
 *
 * While it animates the ball flies above and to the left of the logo (about 0.8 of the
 * logo height above, 0.6 to the left), so do not clip the parent with overflow hidden.
 */
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, SVGProps } from "react";
import { MARK } from "./markPath";

type Props = Omit<SVGProps<SVGSVGElement>, "height" | "width" | "children"> & {
  /** "mark" is the symbol alone, "lockup" adds the name. */
  variant?: "mark" | "lockup";
  /** false: still. true: play once on mount. "loop": replay every `loopEvery` ms. */
  animate?: boolean | "loop";
  /** Replay the intro when the pointer enters (only once the last run has finished). */
  replayOnHover?: boolean;
  /** Height in px or any CSS length. The width follows. */
  height?: number | string;
  /** Length of one run in ms. */
  duration?: number;
  /** Gap between loop starts in ms. */
  loopEvery?: number;
  /** Colour of the ball. Defaults to var(--mp-ball, #9E0C24). */
  ballColor?: string;
  /** Accessible name. */
  title?: string;
};

const DURATION = 4500;
export { MARK };
export const MOSES = "M424 72V10.59H442.96L444.47 19.78H445.28Q447.49 16.29 450.75 13.91Q454.01 11.52 457.9 10.36Q461.8 9.2 465.87 9.2Q472.96 9.2 477.61 11.93Q482.27 14.66 484.48 19.78H485.29Q487.5 16.29 490.7 13.91Q493.9 11.52 497.73 10.36Q501.57 9.2 505.53 9.2Q512.62 9.2 517.27 11.93Q521.92 14.66 524.19 19.78Q526.46 24.9 526.46 32.23V72H503.32V35.02Q503.32 33.04 502.85 31.47Q502.39 29.9 501.46 28.74Q500.53 27.57 499.13 26.93Q497.73 26.29 495.99 26.29Q493.2 26.29 491.11 27.63Q489.01 28.97 487.91 31.12Q486.8 33.27 486.8 35.95V72H463.66V35.02Q463.66 33.04 463.19 31.47Q462.73 29.9 461.8 28.74Q460.87 27.57 459.47 26.93Q458.08 26.29 456.33 26.29Q453.54 26.29 451.5 27.63Q449.47 28.97 448.31 31.12Q447.14 33.27 447.14 35.95V72ZM567.39 73.4Q556.93 73.4 549.19 69.85Q541.46 66.3 537.15 59.15Q532.85 52 532.85 41.3Q532.85 30.48 537.15 23.39Q541.46 16.29 549.19 12.75Q556.93 9.2 567.39 9.2Q577.86 9.2 585.65 12.75Q593.44 16.29 597.75 23.39Q602.05 30.48 602.05 41.3Q602.05 52 597.75 59.15Q593.44 66.3 585.65 69.85Q577.86 73.4 567.39 73.4ZM567.39 57.7Q571.46 57.7 574.02 56.13Q576.58 54.55 577.74 51.65Q578.91 48.74 578.91 44.67V38.04Q578.91 33.97 577.74 31Q576.58 28.04 574.02 26.47Q571.46 24.9 567.39 24.9Q563.32 24.9 560.82 26.47Q558.32 28.04 557.16 31Q555.99 33.97 555.99 38.04V44.67Q555.99 48.74 557.16 51.65Q558.32 54.55 560.82 56.13Q563.32 57.7 567.39 57.7ZM636.93 73.4Q631.35 73.4 625.83 72.29Q620.3 71.19 615.71 68.8Q611.12 66.42 608.32 62.7Q605.53 58.97 605.53 53.62Q605.53 53.28 605.53 52.87Q605.53 52.46 605.65 52H627.16Q627.05 52.35 627.05 52.69Q627.05 53.04 627.05 53.28Q627.16 55.37 628.5 56.76Q629.84 58.16 632.05 58.86Q634.26 59.56 636.93 59.56Q638.56 59.56 640.83 59.32Q643.1 59.09 644.84 58.16Q646.59 57.23 646.59 55.02Q646.59 53.04 644.55 52.05Q642.52 51.07 639.2 50.43Q635.89 49.79 631.93 49.09Q627.63 48.39 623.27 47.29Q618.91 46.18 615.19 44.15Q611.46 42.11 609.2 38.74Q606.93 35.37 606.93 30.02Q606.93 23.97 609.43 19.9Q611.93 15.83 616.29 13.44Q620.65 11.06 626.18 10.07Q631.7 9.08 637.75 9.08Q642.98 9.08 648.16 10.07Q653.33 11.06 657.64 13.21Q661.94 15.36 664.5 18.85Q667.06 22.34 667.06 27.34Q667.06 27.69 667.06 28.21Q667.06 28.74 666.94 28.97H645.66V28.04Q645.66 26.29 644.44 25.19Q643.21 24.08 641.3 23.56Q639.38 23.04 637.4 23.04Q636.7 23.04 635.31 23.1Q633.91 23.15 632.46 23.5Q631 23.85 630.01 24.67Q629.03 25.48 629.03 26.99Q629.03 28.39 630.36 29.26Q631.7 30.13 633.97 30.66Q636.24 31.18 639.03 31.76Q643.45 32.57 648.56 33.33Q653.68 34.09 658.28 35.89Q662.87 37.69 665.78 41.35Q668.68 45.02 668.68 51.65Q668.68 57.93 666.13 62.17Q663.57 66.42 659.15 68.86Q654.73 71.3 648.97 72.35Q643.21 73.4 636.93 73.4ZM708.1 73.4Q697.06 73.4 688.97 69.96Q680.89 66.53 676.53 59.44Q672.17 52.35 672.17 41.3Q672.17 30.48 676.47 23.39Q680.77 16.29 688.51 12.75Q696.24 9.2 706.71 9.2Q717.76 9.2 725.49 12.63Q733.22 16.06 737.3 23.15Q741.37 30.25 741.37 41.3V45.25H695.31Q695.31 49.44 696.53 52.46Q697.75 55.49 700.49 57.06Q703.22 58.63 707.64 58.63Q710.78 58.63 712.93 57.93Q715.08 57.23 716.42 56.01Q717.76 54.79 718.34 53.16Q718.92 51.53 718.92 49.67H741.37Q741.37 55.14 739.27 59.56Q737.18 63.98 732.99 67.06Q728.81 70.14 722.58 71.77Q716.36 73.4 708.1 73.4ZM695.43 34.32H717.99Q717.99 31.88 717.29 29.96Q716.59 28.04 715.26 26.7Q713.92 25.36 712 24.67Q710.08 23.97 707.64 23.97Q703.8 23.97 701.24 25.25Q698.68 26.53 697.29 28.79Q695.89 31.06 695.43 34.32ZM776.25 73.4Q770.67 73.4 765.14 72.29Q759.62 71.19 755.03 68.8Q750.43 66.42 747.64 62.7Q744.85 58.97 744.85 53.62Q744.85 53.28 744.85 52.87Q744.85 52.46 744.97 52H766.48Q766.36 52.35 766.36 52.69Q766.36 53.04 766.36 53.28Q766.48 55.37 767.82 56.76Q769.16 58.16 771.37 58.86Q773.58 59.56 776.25 59.56Q777.88 59.56 780.15 59.32Q782.41 59.09 784.16 58.16Q785.9 57.23 785.9 55.02Q785.9 53.04 783.87 52.05Q781.83 51.07 778.52 50.43Q775.2 49.79 771.25 49.09Q766.95 48.39 762.58 47.29Q758.22 46.18 754.5 44.15Q750.78 42.11 748.51 38.74Q746.24 35.37 746.24 30.02Q746.24 23.97 748.75 19.9Q751.25 15.83 755.61 13.44Q759.97 11.06 765.49 10.07Q771.02 9.08 777.06 9.08Q782.3 9.08 787.47 10.07Q792.65 11.06 796.95 13.21Q801.25 15.36 803.81 18.85Q806.37 22.34 806.37 27.34Q806.37 27.69 806.37 28.21Q806.37 28.74 806.26 28.97H784.97V28.04Q784.97 26.29 783.75 25.19Q782.53 24.08 780.61 23.56Q778.69 23.04 776.72 23.04Q776.02 23.04 774.62 23.1Q773.23 23.15 771.77 23.5Q770.32 23.85 769.33 24.67Q768.34 25.48 768.34 26.99Q768.34 28.39 769.68 29.26Q771.02 30.13 773.28 30.66Q775.55 31.18 778.34 31.76Q782.76 32.57 787.88 33.33Q793 34.09 797.59 35.89Q802.19 37.69 805.09 41.35Q808 45.02 808 51.65Q808 57.93 805.44 62.17Q802.88 66.42 798.46 68.86Q794.04 71.3 788.29 72.35Q782.53 73.4 776.25 73.4Z";
export const PETER = "M424 198.91V114.59H442.84L444.82 123.32H445.63Q448.89 117.85 453.66 115.52Q458.42 113.2 464.36 113.2Q472.5 113.2 478.31 116.75Q484.13 120.29 487.21 127.44Q490.29 134.6 490.29 145.41Q490.29 156.11 487.21 163.21Q484.13 170.3 478.31 173.85Q472.5 177.4 464.36 177.4Q461.1 177.4 458.02 176.7Q454.94 176 452.38 174.43Q449.82 172.86 447.96 170.42H447.14V198.91ZM457.15 160.3Q460.75 160.3 462.96 158.79Q465.17 157.28 466.16 154.6Q467.15 151.93 467.15 148.32V142.16Q467.15 138.55 466.16 135.88Q465.17 133.2 462.96 131.75Q460.75 130.29 457.15 130.29Q453.54 130.29 451.27 132.04Q449 133.78 447.96 136.75Q446.91 139.71 446.91 143.32V147.16Q446.91 149.83 447.49 152.22Q448.07 154.6 449.3 156.4Q450.52 158.21 452.49 159.25Q454.47 160.3 457.15 160.3ZM529.94 177.4Q518.9 177.4 510.81 173.96Q502.73 170.53 498.37 163.44Q494.01 156.35 494.01 145.3Q494.01 134.48 498.31 127.39Q502.61 120.29 510.35 116.75Q518.08 113.2 528.55 113.2Q539.6 113.2 547.33 116.63Q555.06 120.06 559.13 127.15Q563.21 134.25 563.21 145.3V149.25H517.15Q517.15 153.44 518.37 156.46Q519.59 159.49 522.33 161.06Q525.06 162.63 529.48 162.63Q532.62 162.63 534.77 161.93Q536.92 161.23 538.26 160.01Q539.6 158.79 540.18 157.16Q540.76 155.53 540.76 153.67H563.21Q563.21 159.14 561.11 163.56Q559.02 167.98 554.83 171.06Q550.65 174.14 544.42 175.77Q538.2 177.4 529.94 177.4ZM517.27 138.32H539.83Q539.83 135.88 539.13 133.96Q538.43 132.04 537.1 130.7Q535.76 129.36 533.84 128.67Q531.92 127.97 529.48 127.97Q525.64 127.97 523.08 129.25Q520.52 130.53 519.13 132.79Q517.73 135.06 517.27 138.32ZM595.76 177.4Q589.48 177.4 584.66 175.94Q579.83 174.49 577.16 170.88Q574.48 167.28 574.48 161V130.29H565.87V114.59H575.41L580.41 95.99H597.62V114.59H610.65V130.29H597.62V153.67Q597.62 157.62 598.9 159.66Q600.18 161.7 604.14 161.7H610.65V175.3Q608.79 175.88 606.06 176.41Q603.32 176.93 600.59 177.16Q597.86 177.4 595.76 177.4ZM649.84 177.4Q638.79 177.4 630.71 173.96Q622.62 170.53 618.26 163.44Q613.9 156.35 613.9 145.3Q613.9 134.48 618.2 127.39Q622.51 120.29 630.24 116.75Q637.98 113.2 648.44 113.2Q659.49 113.2 667.22 116.63Q674.96 120.06 679.03 127.15Q683.1 134.25 683.1 145.3V149.25H637.04Q637.04 153.44 638.27 156.46Q639.49 159.49 642.22 161.06Q644.95 162.63 649.37 162.63Q652.51 162.63 654.66 161.93Q656.82 161.23 658.15 160.01Q659.49 158.79 660.07 157.16Q660.65 155.53 660.65 153.67H683.1Q683.1 159.14 681.01 163.56Q678.91 167.98 674.73 171.06Q670.54 174.14 664.32 175.77Q658.09 177.4 649.84 177.4ZM637.16 138.32H659.72Q659.72 135.88 659.03 133.96Q658.33 132.04 656.99 130.7Q655.65 129.36 653.73 128.67Q651.81 127.97 649.37 127.97Q645.53 127.97 642.98 129.25Q640.42 130.53 639.02 132.79Q637.63 135.06 637.16 138.32ZM689.61 176V114.59H708.56L710.08 123.9H710.89Q712.4 120.41 714.79 117.97Q717.17 115.52 720.31 114.3Q723.45 113.08 726.94 113.08Q729.26 113.08 731.13 113.55Q732.99 114.01 733.8 114.48V133.9H726.36Q722.64 133.9 720.02 134.89Q717.4 135.88 715.83 137.8Q714.26 139.71 713.51 142.45Q712.75 145.18 712.75 148.67V176Z";
const CSS = `.mpl-a *{animation-duration:var(--mp-duration,4.5s);animation-timing-function:linear;animation-fill-mode:both;animation-iteration-count:1;transform-box:fill-box}.mpl-br{transform:scaleX(0)}@keyframes mpl-c0{0%, 2.67%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}3.47%{opacity:1}12%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}16%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c0{animation-name:mpl-c0;transform-origin:50% 100%}@keyframes mpl-b0{0%, 77.33%{transform:scaleX(1)}82.16%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b0{animation-name:mpl-b0;transform-origin:100% 50%}@keyframes mpl-d0{0%, 34.67%{transform:none;animation-timing-function:cubic-bezier(.3,0,.6,1)}36.4%{transform:translateY(7px);animation-timing-function:cubic-bezier(.16,1,.3,1)}44%, 100%{transform:none}}.mpl-a .mpl-d0{animation-name:mpl-d0}@keyframes mpl-c1{0%, 4.4%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}5.2%{opacity:1}11.73%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}15.73%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c1{animation-name:mpl-c1;transform-origin:50% 100%}@keyframes mpl-b1{0%, 82.42%{transform:scaleX(1)}82.64%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b1{animation-name:mpl-b1;transform-origin:100% 50%}@keyframes mpl-c2{0%, 6.13%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}6.93%{opacity:1}13.47%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}17.47%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c2{animation-name:mpl-c2;transform-origin:50% 100%}@keyframes mpl-b2{0%, 82.82%{transform:scaleX(1)}82.97%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b2{animation-name:mpl-b2;transform-origin:100% 50%}@keyframes mpl-c3{0%, 7.87%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}8.67%{opacity:1}15.2%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}19.2%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c3{animation-name:mpl-c3;transform-origin:50% 100%}@keyframes mpl-b3{0%, 83.11%{transform:scaleX(1)}83.23%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b3{animation-name:mpl-b3;transform-origin:100% 50%}@keyframes mpl-c4{0%, 9.6%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}10.4%{opacity:1}16.93%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}20.93%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c4{animation-name:mpl-c4;transform-origin:50% 100%}@keyframes mpl-c5{0%, 11.33%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}12.13%{opacity:1}18.67%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}22.67%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c5{animation-name:mpl-c5;transform-origin:50% 100%}@keyframes mpl-b5{0%, 83.52%{transform:scaleX(1)}83.6%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b5{animation-name:mpl-b5;transform-origin:100% 50%}@keyframes mpl-c6{0%, 13.07%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}13.87%{opacity:1}20.4%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}24.4%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c6{animation-name:mpl-c6;transform-origin:50% 100%}@keyframes mpl-b6{0%, 83.68%{transform:scaleX(1)}83.77%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b6{animation-name:mpl-b6;transform-origin:100% 50%}@keyframes mpl-c7{0%, 14.8%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}15.6%{opacity:1}22.13%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}26.13%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c7{animation-name:mpl-c7;transform-origin:50% 100%}@keyframes mpl-b7{0%, 83.85%{transform:scaleX(1)}83.94%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b7{animation-name:mpl-b7;transform-origin:100% 50%}@keyframes mpl-c8{0%, 16.53%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}17.33%{opacity:1}25.87%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}29.87%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c8{animation-name:mpl-c8;transform-origin:50% 100%}@keyframes mpl-b8{0%, 84.03%{transform:scaleX(1)}84.7%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b8{animation-name:mpl-b8;transform-origin:100% 50%}@keyframes mpl-d8{0%, 50.67%{transform:none;animation-timing-function:cubic-bezier(.3,0,.6,1)}52.4%{transform:translateY(7px);animation-timing-function:cubic-bezier(.16,1,.3,1)}60%, 100%{transform:none}}.mpl-a .mpl-d8{animation-name:mpl-d8}@keyframes mpl-c9{0%, 18.27%{opacity:0;transform:scaleY(0);animation-timing-function:cubic-bezier(.16,1,.3,1)}19.07%{opacity:1}27.6%{transform:scaleY(1.035);animation-timing-function:cubic-bezier(.3,0,.3,1)}31.6%, 100%{opacity:1;transform:none}}.mpl-a .mpl-c9{animation-name:mpl-c9;transform-origin:50% 100%}@keyframes mpl-b9{0%, 85.44%{transform:scaleX(1)}90.67%, 100%{transform:scaleX(0)}}.mpl-a .mpl-b9{animation-name:mpl-b9;transform-origin:100% 50%}@keyframes mpl-q{0%, 33.87%{transform:none}34.67%{transform:scale(1.13,.8);animation-timing-function:cubic-bezier(.3,0,.3,1)}37.6%{transform:scale(.96,1.05);animation-timing-function:cubic-bezier(.3,0,.3,1)}41.33%{transform:none}49.87%{transform:none}50.67%{transform:scale(1.13,.8);animation-timing-function:cubic-bezier(.3,0,.3,1)}53.6%{transform:scale(.96,1.05);animation-timing-function:cubic-bezier(.3,0,.3,1)}57.33%{transform:none}100%{transform:none}}.mpl-a .mpl-q{animation-name:mpl-q;transform-origin:50% 100%}@keyframes mpl-x{0%, 26.67%{transform:translateX(-388px);opacity:0}28.67%{opacity:1}34.67%{transform:translateX(-308px)}50.67%{transform:translateX(-148px)}62%, 100%{transform:none;opacity:1}}.mpl-a .mpl-x{animation-name:mpl-x}@keyframes mpl-y{0%, 26.67%{transform:translateY(-150px);animation-timing-function:cubic-bezier(.33,0,.67,.33)}34.67%{transform:translateY(-112px);animation-timing-function:cubic-bezier(.33,.67,.67,1)}42.67%{transform:translateY(-150px);animation-timing-function:cubic-bezier(.33,0,.67,.33)}50.67%{transform:translateY(-112px);animation-timing-function:cubic-bezier(.33,.67,.67,1)}57.33%{transform:translateY(-148px);animation-timing-function:cubic-bezier(.33,0,.67,.33)}64%{transform:translateY(7px);animation-timing-function:cubic-bezier(.16,1,.3,1)}73.33%, 100%{transform:none}}.mpl-a .mpl-y{animation-name:mpl-y}@keyframes mpl-u{0%, 72%{opacity:0}72.13%, 78.67%{opacity:1}78.8%, 84%{opacity:0}84.13%, 90.67%{opacity:1}90.8%, 96%{opacity:0}96.13%, 102.67%{opacity:1}100%{opacity:1}}.mpl-a .mpl-u{animation-name:mpl-u}@keyframes mpl-n0{0%, 77.33%{opacity:0;transform:translateX(-14px);animation-timing-function:cubic-bezier(.16,1,.3,1)}93.33%, 100%{opacity:1;transform:none}}.mpl-a .mpl-n0{animation-name:mpl-n0}@keyframes mpl-n1{0%, 81.33%{opacity:0;transform:translateX(-14px);animation-timing-function:cubic-bezier(.16,1,.3,1)}97.33%, 100%{opacity:1;transform:none}}.mpl-a .mpl-n1{animation-name:mpl-n1}@media (prefers-reduced-motion:reduce){.mpl-a,.mpl-a *{animation:none!important}}`;

export function MosesPeterLogo({
  variant = "mark",
  animate = false,
  replayOnHover = false,
  height = 40,
  duration = DURATION,
  loopEvery = 8000,
  ballColor,
  title = "Moses Peter",
  className,
  style,
  onMouseEnter,
  ...rest
}: Props) {
  const [run, setRun] = useState(0);
  const startedAt = useRef(0);
  const lockup = variant === "lockup";
  const width = lockup ? 808 : 384;

  useEffect(() => {
    startedAt.current = Date.now();
  }, [run]);

  useEffect(() => {
    if (animate !== "loop") return;
    const id = window.setInterval(() => setRun((n) => n + 1), Math.max(loopEvery, duration));
    return () => window.clearInterval(id);
  }, [animate, loopEvery, duration]);

  const vars = {
    overflow: "visible",
    height,
    width: "auto",
    aspectRatio: `${width} / 200`,
    "--mp-duration": `${duration}ms`,
    ...(ballColor ? { "--mp-ball": ballColor } : null),
    ...style,
  } as CSSProperties;

  return (
    <svg
      key={run}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} 200`}
      role="img"
      aria-label={title}
      fill="currentColor"
      className={[animate ? "mpl-a" : "", className].filter(Boolean).join(" ") || undefined}
      style={vars}
      onMouseEnter={(e) => {
        onMouseEnter?.(e);
        if (animate && replayOnHover && Date.now() - startedAt.current > duration) setRun((n) => n + 1);
      }}
      {...rest}
    >
      <title>{title}</title>
      {animate ? (
        <>
          <style>{CSS}</style>
          <g className="mpl-d0"><g className="mpl-c0"><path d="M3 0h34a3 3 0 0 1 3 3v66a3 3 0 0 1 -3 3h-34a3 3 0 0 1 -3 -3v-66a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b0" x="0" y="68.6" width="40" height="30.8"/><path d="M3 96h34a3 3 0 0 1 3 3v98a3 3 0 0 1 -3 3h-34a3 3 0 0 1 -3 -3v-98a3 3 0 0 1 3 -3z"/></g></g><g className="mpl-c1"><path d="M51 18h2a3 3 0 0 1 3 3v48a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-48a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b1" x="48" y="68.6" width="8" height="30.8"/><path d="M51 96h2a3 3 0 0 1 3 3v44a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-44a3 3 0 0 1 3 -3z"/></g><g className="mpl-c2"><path d="M67 36h2a3 3 0 0 1 3 3v30a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-30a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b2" x="64" y="68.6" width="8" height="30.8"/><path d="M67 96h2a3 3 0 0 1 3 3v62a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-62a3 3 0 0 1 3 -3z"/></g><g className="mpl-c3"><path d="M83 54h2a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-12a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b3" x="80" y="68.6" width="8" height="30.8"/><path d="M83 96h2a3 3 0 0 1 3 3v80a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-80a3 3 0 0 1 3 -3z"/></g><g className="mpl-c4"><path d="M99 96h2a3 3 0 0 1 3 3V194L100 200L96 194V99a3 3 0 0 1 3 -3z"/></g><g className="mpl-c5"><path d="M115 54h2a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-12a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b5" x="112" y="68.6" width="8" height="30.8"/><path d="M115 96h2a3 3 0 0 1 3 3v80a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-80a3 3 0 0 1 3 -3z"/></g><g className="mpl-c6"><path d="M131 36h2a3 3 0 0 1 3 3v30a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-30a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b6" x="128" y="68.6" width="8" height="30.8"/><path d="M131 96h2a3 3 0 0 1 3 3v62a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-62a3 3 0 0 1 3 -3z"/></g><g className="mpl-c7"><path d="M147 18h2a3 3 0 0 1 3 3v48a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-48a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b7" x="144" y="68.6" width="8" height="30.8"/><path d="M147 96h2a3 3 0 0 1 3 3v44a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-44a3 3 0 0 1 3 -3z"/></g><g className="mpl-d8"><g className="mpl-c8"><path d="M163 0h34a3 3 0 0 1 3 3v66a3 3 0 0 1 -3 3h-34a3 3 0 0 1 -3 -3v-66a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b8" x="160" y="68.6" width="40" height="30.8"/><path d="M163 96h34a3 3 0 0 1 3 3v98a3 3 0 0 1 -3 3h-34a3 3 0 0 1 -3 -3v-98a3 3 0 0 1 3 -3z"/></g></g><g className="mpl-c9"><path d="M227 0h34a3 3 0 0 1 3 3v66a3 3 0 0 1 -3 3h-34a3 3 0 0 1 -3 -3v-66a3 3 0 0 1 3 -3z"/><rect className="mpl-br mpl-b9" x="224" y="68.6" width="40" height="30.8"/><path d="M227 96h34a3 3 0 0 1 3 3v98a3 3 0 0 1 -3 3h-34a3 3 0 0 1 -3 -3v-98a3 3 0 0 1 3 -3z"/></g><g className="mpl-x"><g className="mpl-y"><g className="mpl-q"><circle cx="328" cy="56" r="56" fill="var(--mp-ball,#9E0C24)"/></g></g></g><path className="mpl-u" d="M275 192h106a3 3 0 0 1 3 3v2a3 3 0 0 1 -3 3h-106a3 3 0 0 1 -3 -3v-2a3 3 0 0 1 3 -3z"/>
        </>
      ) : (
        <>
          <path d={MARK} />
          <circle cx="328" cy="56" r="56" fill="var(--mp-ball,#9E0C24)" />
        </>
      )}
      {lockup && (
        <>
          <path className={animate ? "mpl-n0" : undefined} d={MOSES} />
          <path className={animate ? "mpl-n1" : undefined} d={PETER} />
        </>
      )}
    </svg>
  );
}

export default MosesPeterLogo;
