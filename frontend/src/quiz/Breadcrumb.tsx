type Crumb = {
    href?: string;
    label: string;
    trunc?: boolean;
};

type Props = {
    crumbs: Crumb[];
};

const Breadcrumb = ({ crumbs }: Props) => (
    <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
            <li>
                <a href="/">netlabs</a>
            </li>
            {crumbs.map((crumb, index) => {
                const className = crumb.trunc ? "crumb-trunc" : undefined;
                return (
                    <li key={index}>
                        {index === crumbs.length - 1 ? (
                            <b className={className} aria-current="page">
                                {crumb.label}
                            </b>
                        ) : crumb.href ? (
                            <a href={crumb.href} className={className}>
                                {crumb.label}
                            </a>
                        ) : (
                            <span className={className}>{crumb.label}</span>
                        )}
                    </li>
                );
            })}
        </ol>
    </nav>
);

export default Breadcrumb;
