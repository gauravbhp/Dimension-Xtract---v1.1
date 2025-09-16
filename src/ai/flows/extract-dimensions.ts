'use server';

/**
 * @fileOverview Extracts all dimension values from a drawing using AI.
 *
 * - extractAllDimensions - A function that handles the dimension extraction process for the entire drawing.
 * - ExtractAllDimensionsInput - The input type for the extractAllDimensions function.
 * - ExtractAllDimensionsOutput - The return type for the extractAllDimensions function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractAllDimensionsInputSchema = z.object({
  drawingDataUri: z
    .string()
    .describe(
      "A drawing (PDF or image) as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type ExtractAllDimensionsInput = z.infer<
  typeof ExtractAllDimensionsInputSchema
>;

const DimensionSchema = z.object({
  panelId: z.string().describe('The Panel ID or Pattern ID associated with the dimension.'),
  dimensionType: z.string().describe('The type of dimension (e.g., "Standard Ply Length", "Standard Ply Width").'),
  dimensionValue: z
    .string()
    .describe('The extracted dimension value (e.g., "4866", "880"). Should be a string containing only the numeric value.'),
});

const ExtractAllDimensionsOutputSchema = z.object({
    dimensions: z.array(DimensionSchema).describe("A list of all dimensions found in the drawing.")
});
export type ExtractAllDimensionsOutput = z.infer<
  typeof ExtractAllDimensionsOutputSchema
>;

export async function extractAllDimensions(
  input: ExtractAllDimensionsInput
): Promise<ExtractAllDimensionsOutput> {
  return extractAllDimensionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractAllDimensionsPrompt',
  input: {schema: ExtractAllDimensionsInputSchema},
  output: {schema: ExtractAllDimensionsOutputSchema},
  prompt: `You are an expert at reading engineering and architectural drawings, instruction sheets, and tables. Your task is to extract ALL dimension information from the provided image.

The image contains a table with columns like 'PATTERN ID', 'STANDARD PLY LENGTH', and 'STANDARD PLY WIDTH'. For each row in the table, you must extract the values.

For each row, you will create two dimension entries:
1. One for the 'STANDARD PLY LENGTH'.
2. One for the 'STANDARD PLY WIDTH'.

Both entries for a given row will share the same 'PATTERN ID' as the 'panelId'.

- 'panelId' should be the value from the 'PATTERN ID' column.
- 'dimensionType' must be one of two exact strings: "Standard Ply Length" or "Standard Ply Width".
- 'dimensionValue' should be the corresponding numerical value, as a string.

Example: For a row with PATTERN ID 'PS_2-1_1A', STANDARD PLY LENGTH '4866', and STANDARD PLY WIDTH '880', you must generate two dimension objects:
- { panelId: 'PS_2-1_1A', dimensionType: 'Standard Ply Length', dimensionValue: '4866' }
- { panelId: 'PS_2-1_1A', dimensionType: 'Standard Ply Width', dimensionValue: '880' }

If you cannot find any valid data in the drawing, you MUST return an empty 'dimensions' array. Do not guess or invent data.

Analyze the entire document to find all panels and their dimensions. Compile a complete list of all dimensions present.

Drawing:
{{media url=drawingDataUri}}

Return a JSON object containing a 'dimensions' array with all the extracted data.`,
});

const extractAllDimensionsFlow = ai.defineFlow(
  {
    name: 'extractAllDimensionsFlow',
    inputSchema: ExtractAllDimensionsInputSchema,
    outputSchema: ExtractAllDimensionsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output ?? {dimensions: []};
  }
);
