import type { ConfigSection } from "./parse";
import { Lines } from "./Lines";

const ConfigBody = ({ sections }: { sections: ConfigSection[] }) => (
    <pre>
        <code>
            {sections.map((section, i) => (
                <span className="device" key={i}>
                    {section.host && (
                        <span className="device-name">
                            <b>{section.host}</b>
                            {section.note && <span> {section.note}</span>}
                        </span>
                    )}
                    <Lines lines={section.lines} />
                </span>
            ))}
        </code>
    </pre>
);

export default ConfigBody;
