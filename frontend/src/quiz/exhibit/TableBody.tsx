import type { Table } from "./parse";

type Props = {
    tables: Table[];
    note?: string;
};

const TableBody = ({ tables, note }: Props) => (
    <>
        {tables.map((table, i) => (
            <table key={i}>
                {table.caption && <caption>{table.caption}</caption>}
                <thead>
                    <tr>
                        {table.head.map((text, j) => (
                            <th scope="col" className={table.align[j]} key={j}>
                                {text}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {table.rows.map((row, j) => (
                        <tr key={j}>
                            {row.map((text, k) =>
                                k === 0 ? (
                                    <th
                                        scope="row"
                                        className={table.align[k]}
                                        key={k}
                                    >
                                        {text}
                                    </th>
                                ) : (
                                    <td className={table.align[k]} key={k}>
                                        {text}
                                    </td>
                                ),
                            )}
                        </tr>
                    ))}
                </tbody>
            </table>
        ))}
        {note && <pre className="note">{note}</pre>}
    </>
);

export default TableBody;
