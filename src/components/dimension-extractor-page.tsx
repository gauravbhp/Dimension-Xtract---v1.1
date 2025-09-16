"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { Upload, Download, Loader2, Target, Scan, Trash2, Key, Ruler } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { extractAllDimensions } from "@/ai/flows/extract-dimensions";
import { Badge } from "./ui/badge";

type PanelDimension = {
    panelId: string;
    length: string;
    width: string;
};

export function DimensionExtractorPage() {
  const { toast } = useToast();
  const [drawing, setDrawing] = useState<string | null>(null);
  const [panelDimensions, setPanelDimensions] = useState<PanelDimension[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && (file.type.startsWith("image/") || file.type === 'application/pdf')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const drawingDataUri = e.target?.result as string;
        setDrawing(drawingDataUri);
        setPanelDimensions([]);
        handleExtractAllDimensions(drawingDataUri);
      };
      reader.readAsDataURL(file);
    } else {
      toast({
        title: "Invalid File Type",
        description: "Please upload an image or PDF file.",
        variant: "destructive",
      });
    }
  };

  const processExtractedData = (data: {panelId: string, dimensionType: string, dimensionValue: string}[]) => {
      const panels: Record<string, Partial<PanelDimension>> = {};

      data.forEach(dim => {
          if (!panels[dim.panelId]) {
              panels[dim.panelId] = { panelId: dim.panelId };
          }
          if (dim.dimensionType.toLowerCase().includes('length')) {
              panels[dim.panelId].length = dim.dimensionValue;
          } else if (dim.dimensionType.toLowerCase().includes('width')) {
              panels[dim.panelId].width = dim.dimensionValue;
          }
      });
      
      return Object.values(panels).map(p => ({
          panelId: p.panelId || '',
          length: p.length || 'N/A',
          width: p.width || 'N/A',
      }));
  };

  const handleExtractAllDimensions = async (drawingDataUri: string) => {
    if (!drawingDataUri) {
      toast({ title: "Error", description: "No drawing uploaded.", variant: "destructive" });
      return;
    }

    setIsExtracting(true);
    try {
      const result = await extractAllDimensions({
        drawingDataUri: drawingDataUri,
      });

      if (result?.dimensions && result.dimensions.length > 0) {
        const newPanelDimensions = processExtractedData(result.dimensions);
        setPanelDimensions(newPanelDimensions);
        toast({ title: "Success", description: `Extracted dimensions for ${newPanelDimensions.length} panels.` });
      } else {
        setPanelDimensions([]);
        toast({
            title: "No Dimensions Found",
            description: "The AI could not find any dimensions in the drawing. Please try a different file.",
            variant: "destructive"
        });
      }
    } catch (error) {
      console.error("Extraction failed:", error);
      toast({
        title: "Extraction Failed",
        description: "An unexpected error occurred while analyzing the drawing. The AI model may be unable to process this file. Please try again with a different one.",
        variant: "destructive",
      });
    } finally {
      setIsExtracting(false);
    }
  };


  const handleDownloadCsv = () => {
    if (panelDimensions.length === 0) {
      toast({ title: "No Data", description: "There are no dimensions to export." });
      return;
    }
    const csvHeader = "Panel ID,Length,Width\n";
    const csvRows = panelDimensions.map(d => 
        `"${d.panelId.replace(/"/g, '""')}","${d.length.replace(/"/g, '""')}","${d.width.replace(/"/g, '""')}"`
    ).join("\n");
    const csvContent = csvHeader + csvRows;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'dimensions.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleClear = () => {
    setDrawing(null);
    setPanelDimensions([]);
    if(fileInputRef.current) {
        fileInputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      <header className="flex items-center justify-between p-4 border-b shrink-0">
        <div className="flex items-center gap-3">
          <Target className="w-8 h-8 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">Dimension Xtract</h1>
        </div>
        {drawing && (
            <Button variant="destructive" size="sm" onClick={handleClear}>
              <Trash2 className="w-4 h-4 mr-2" />
              Clear Drawing
            </Button>
        )}
      </header>

      <main className="grid md:grid-cols-3 flex-1 gap-6 p-6 overflow-hidden">
        <section className="md:col-span-2 h-full flex items-center justify-center">
          <Card className="w-full h-full flex flex-col">
            <CardHeader>
                <CardTitle>Drawing Canvas</CardTitle>
                <CardDescription>
                    {drawing ? "All dimensions are extracted automatically." : "Upload a drawing to get started."}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 relative flex items-center justify-center p-2 bg-muted/30 rounded-b-lg">
                <div 
                    ref={imageContainerRef}
                    className="relative w-full h-full"
                >
                    {!drawing && (
                        <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
                             <Scan size={64} className="text-muted-foreground" />
                            <h3 className="text-xl font-semibold">No Drawing Uploaded</h3>
                            <p className="text-muted-foreground">Click the "Upload Drawing" button to begin.</p>
                            <Button onClick={() => fileInputRef.current?.click()}>
                                <Upload className="mr-2 h-4 w-4" />
                                Upload Drawing
                            </Button>
                        </div>
                    )}
                    {drawing && (
                        <Image 
                            src={drawing} 
                            alt="Uploaded drawing" 
                            fill
                            data-ai-hint="engineering drawing"
                            className="object-contain"
                        />
                    )}
                    
                    {(isExtracting) && (
                         <div className="absolute inset-0 bg-background/70 flex flex-col items-center justify-center z-10 rounded-lg">
                            <Loader2 className="h-12 w-12 animate-spin text-primary" />
                            <p className="mt-4 text-lg font-semibold">Extracting all dimensions...</p>
                         </div>
                    )}
                </div>
            </CardContent>
          </Card>
        </section>

        <aside className="md:col-span-1 h-full flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Controls</CardTitle>
              <CardDescription>Upload a file and export your results.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Button onClick={() => fileInputRef.current?.click()} disabled={!!drawing || isExtracting}>
                <Upload className="mr-2 h-4 w-4" />
                Upload Drawing
              </Button>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*,application/pdf" className="hidden" />

              <Button onClick={handleDownloadCsv} disabled={panelDimensions.length === 0 || isExtracting}>
                <Download className="mr-2 h-4 w-4" />
                Download CSV
              </Button>
            </CardContent>
          </Card>

          <Card className="flex-1 flex flex-col overflow-hidden">
            <CardHeader>
              <CardTitle>Extracted Dimensions</CardTitle>
              <CardDescription>Values extracted from your drawing.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Panel ID</TableHead>
                    <TableHead>Length</TableHead>
                    <TableHead>Width</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isExtracting && panelDimensions.length === 0 ? (
                    <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground h-24">
                            <div className="flex items-center justify-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Analyzing drawing...</span>
                            </div>
                      </TableCell>
                    </TableRow>
                  ) : panelDimensions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground h-24">
                        No dimensions extracted yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    panelDimensions.map((dim) => (
                      <TableRow key={dim.panelId}>
                        <TableCell>
                            <Badge variant="secondary" className="gap-1.5">
                                <Key className="w-3 h-3" />
                                {dim.panelId}
                            </Badge>
                        </TableCell>
                        <TableCell>
                             <div className="flex items-center gap-1.5">
                                <Ruler className="w-3 h-3 text-muted-foreground" />
                                <span className="font-semibold">{dim.length}</span>
                            </div>
                        </TableCell>
                        <TableCell>
                            <div className="flex items-center gap-1.5">
                                <Ruler className="w-3 h-3 text-muted-foreground" />
                                <span className="font-semibold">{dim.width}</span>
                            </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </aside>
      </main>
    </div>
  );
}
