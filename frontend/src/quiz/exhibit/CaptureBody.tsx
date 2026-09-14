import type { CaptureBlock } from "./parse";
import { Line, Lines } from "./Lines";

const CaptureBody = ({ blocks }: { blocks: CaptureBlock[] }) => (
    <pre>
        <samp>
            {blocks.map((block, i) => (
                <span className="blk" key={i}>
                    {block.command && (
                        <Line line={block.command} className="ln cmd" />
                    )}
                    <Lines lines={block.output} />
                </span>
            ))}
        </samp>
    </pre>
);

export default CaptureBody;
