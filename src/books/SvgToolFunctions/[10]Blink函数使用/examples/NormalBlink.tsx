import React from "react";
import { SvgWrapper } from "@book-svg-tool/data/SvgWrapper";
// [tool /behaviors 待出口，出口后去注释] import { animateSoftBlink } from "@guohub8080/expub-tool/behaviors";

// ============================================ NormalBlink Component ============================================

export const NormalBlink = () => {
    return (
        <SvgWrapper showReplayButton={true}>
            <svg width="200" height="200" viewBox="0 0 200 200">
                <path
                    d="M100 20 L120 80 L180 80 L130 120 L150 180 L100 140 L50 180 L70 120 L20 80 L80 80 Z"
                    fill="yellow"
                >
                    {animateSoftBlink({
                        minOpacity: 0.2,
                        onceBlinkDurationSeconds: 1.2
                    })}
                </path>
            </svg>
        </SvgWrapper>
    );
};
