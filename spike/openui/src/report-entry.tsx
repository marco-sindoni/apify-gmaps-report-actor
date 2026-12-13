import { Renderer } from '@openuidev/react-lang';
import { createRoot } from 'react-dom/client';
import { library } from './library';
import '@openuidev/react-ui/components.css';
import '@openuidev/react-ui/defaults.css';

/** Runs inside the self-contained report page. Data and the LLM response are embedded as JSON. */
const readJson = (id: string) => JSON.parse(document.getElementById(id)!.textContent!);
const DATA = readJson('report-data') as Record<string, unknown>;
const RESPONSE = readJson('report-ui') as string;

// Data by reference: the generated UI asks for keys, the page answers from embedded data.
const toolProvider = {
    get_report_data: async (args: Record<string, unknown>) => {
        const key = String(args.key);
        if (!(key in DATA)) throw new Error(`Unknown data key: ${key}`);
        return DATA[key];
    },
};

createRoot(document.getElementById('root')!).render(
    <Renderer
        response={RESPONSE}
        library={library}
        toolProvider={toolProvider}
        onError={(errs) => errs.length && console.warn('OpenUI errors', JSON.stringify(errs))}
    />,
);
