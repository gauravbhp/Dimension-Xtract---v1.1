"use client";

import { useState, useRef, useEffect } from "react";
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
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <Target style={styles.headerIcon} />
          <h1 style={styles.title}>Dimension Xtract</h1>
        </div>
        {drawing && (
            <Button variant="destructive" size="sm" onClick={handleClear} style={styles.clearButton}>
              <Trash2 style={styles.buttonIcon} />
              Clear Drawing
            </Button>
        )}
      </header>

      <main style={styles.main}>
        <section style={styles.drawingSection}>
          <Card style={styles.drawingCard}>
            <CardHeader>
                <CardTitle>Drawing Canvas</CardTitle>
                <CardDescription>
                    {drawing ? "All dimensions are extracted automatically." : "Upload a drawing to get started."}
                </CardDescription>
            </CardHeader>
            <CardContent style={styles.drawingContent}>
                <div 
                    ref={imageContainerRef}
                    style={styles.imageContainer}
                >
                    {!drawing && (
                        <div style={styles.uploadPlaceholder}>
                             <Scan size={64} style={styles.placeholderIcon} />
                            <h3 style={styles.placeholderTitle}>No Drawing Uploaded</h3>
                            <p style={styles.placeholderText}>Click the "Upload Drawing" button to begin.</p>
                            <Button onClick={() => fileInputRef.current?.click()} style={styles.uploadButton}>
                                <Upload style={styles.buttonIcon} />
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
                            style={styles.image}
                        />
                    )}
                    
                    {(isExtracting) && (
                         <div style={styles.extractingOverlay}>
                            <Loader2 style={styles.spinner} />
                            <p style={styles.extractingText}>Extracting all dimensions...</p>
                         </div>
                    )}
                </div>
            </CardContent>
          </Card>
        </section>

        <aside style={styles.sidebar}>
          <Card style={styles.controlsCard}>
            <CardHeader>
              <CardTitle>Controls</CardTitle>
              <CardDescription>Upload a file and export your results.</CardDescription>
            </CardHeader>
            <CardContent style={styles.controlsContent}>
              <Button onClick={() => fileInputRef.current?.click()} disabled={!!drawing || isExtracting} style={styles.controlButton}>
                <Upload style={styles.buttonIcon} />
                Upload Drawing
              </Button>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*,application/pdf" style={styles.hiddenInput} />

              <Button onClick={handleDownloadCsv} disabled={panelDimensions.length === 0 || isExtracting} style={styles.controlButton}>
                <Download style={styles.buttonIcon} />
                Download CSV
              </Button>
            </CardContent>
          </Card>

          <Card style={styles.resultsCard}>
            <CardHeader>
              <CardTitle>Extracted Dimensions</CardTitle>
              <CardDescription>Values extracted from your drawing.</CardDescription>
            </CardHeader>
            <CardContent style={styles.resultsContent}>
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
                        <TableCell colSpan={3} style={styles.loadingCell}>
                            <div style={styles.loadingContainer}>
                                <Loader2 style={styles.smallSpinner} />
                                <span>Analyzing drawing...</span>
                            </div>
                      </TableCell>
                    </TableRow>
                  ) : panelDimensions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} style={styles.emptyCell}>
                        No dimensions extracted yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    panelDimensions.map((dim) => (
                      <TableRow key={dim.panelId}>
                        <TableCell>
                            <Badge variant="secondary" style={styles.panelBadge}>
                                <Key style={styles.badgeIcon} />
                                {dim.panelId}
                            </Badge>
                        </TableCell>
                        <TableCell>
                             <div style={styles.dimensionCell}>
                                <Ruler style={styles.dimensionIcon} />
                                <span style={styles.dimensionValue}>{dim.length}</span>
                            </div>
                        </TableCell>
                        <TableCell>
                            <div style={styles.dimensionCell}>
                                <Ruler style={styles.dimensionIcon} />
                                <span style={styles.dimensionValue}>{dim.width}</span>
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

      <style jsx>{`
        .container {
          display: flex;
          flex-direction: column;
          height: 100vh;
          background-color: #fff;
        }
        
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1rem;
          border-bottom: 1px solid #e5e7eb;
          flex-shrink: 0;
        }
        
        .header-left {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        
        .header-icon {
          width: 2rem;
          height: 2rem;
          color: #3b82f6;
        }
        
        .title {
          font-size: 1.5rem;
          font-weight: bold;
          color: #111827;
          margin: 0;
        }
        
        .clear-button {
          display: flex;
          align-items: center;
        }
        
        .button-icon {
          width: 1rem;
          height: 1rem;
          margin-right: 0.5rem;
        }
        
        .main {
          display: grid;
          grid-template-columns: 2fr 1fr;
          flex: 1;
          gap: 1.5rem;
          padding: 1.5rem;
          overflow: hidden;
        }
        
        .drawing-section {
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .drawing-card {
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
        }
        
        .drawing-content {
          flex: 1;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0.5rem;
          background-color: rgba(243, 244, 246, 0.3);
          border-bottom-left-radius: 0.5rem;
          border-bottom-right-radius: 0.5rem;
        }
        
        .image-container {
          position: relative;
          width: 100%;
          height: 100%;
        }
        
        .upload-placeholder {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100%;
          gap: 1rem;
          text-align: center;
        }
        
        .placeholder-icon {
          color: #9ca3af;
        }
        
        .placeholder-title {
          font-size: 1.25rem;
          font-weight: 600;
          margin: 0;
        }
        
        .placeholder-text {
          color: #9ca3af;
          margin: 0;
        }
        
        .upload-button {
          display: flex;
          align-items: center;
        }
        
        .image {
          object-fit: contain;
        }
        
        .extracting-overlay {
          position: absolute;
          inset: 0;
          background-color: rgba(255, 255, 255, 0.7);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          z-index: 10;
          border-radius: 0.5rem;
        }
        
        .spinner {
          height: 3rem;
          width: 3rem;
          animation: spin 1s linear infinite;
          color: #3b82f6;
        }
        
        .extracting-text {
          margin-top: 1rem;
          font-size: 1.125rem;
          font-weight: 600;
        }
        
        .sidebar {
          height: 100%;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        
        .controls-card, .results-card {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        
        .controls-content {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        
        .control-button {
          display: flex;
          align-items: center;
        }
        
        .hidden-input {
          display: none;
        }
        
        .results-content {
          flex: 1;
          overflow-y: auto;
          padding: 0;
        }
        
        .loading-cell, .empty-cell {
          text-align: center;
          color: #9ca3af;
          height: 6rem;
        }
        
        .loading-container {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }
        
        .small-spinner {
          width: 1rem;
          height: 1rem;
          animation: spin 1s linear infinite;
        }
        
        .panel-badge {
          display: flex;
          align-items: center;
          gap: 0.375rem;
        }
        
        .badge-icon {
          width: 0.75rem;
          height: 0.75rem;
        }
        
        .dimension-cell {
          display: flex;
          align-items: center;
          gap: 0.375rem;
        }
        
        .dimension-icon {
          width: 0.75rem;
          height: 0.75rem;
          color: #9ca3af;
        }
        
        .dimension-value {
          font-weight: 600;
        }
        
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    backgroundColor: '#fff',
  } as React.CSSProperties,
  
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '1rem',
    borderBottom: '1px solid #e5e7eb',
    flexShrink: 0,
  } as React.CSSProperties,
  
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  } as React.CSSProperties,
  
  headerIcon: {
    width: '2rem',
    height: '2rem',
    color: '#3b82f6',
  } as React.CSSProperties,
  
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    color: '#111827',
    margin: 0,
  } as React.CSSProperties,
  
  clearButton: {
    display: 'flex',
    alignItems: 'center',
  } as React.CSSProperties,
  
  buttonIcon: {
    width: '1rem',
    height: '1rem',
    marginRight: '0.5rem',
  } as React.CSSProperties,
  
  main: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr',
    flex: 1,
    gap: '1.5rem',
    padding: '1.5rem',
    overflow: 'hidden',
  } as React.CSSProperties,
  
  drawingSection: {
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  } as React.CSSProperties,
  
  drawingCard: {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
  } as React.CSSProperties,
  
  drawingContent: {
    flex: 1,
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.5rem',
    backgroundColor: 'rgba(243, 244, 246, 0.3)',
    borderBottomLeftRadius: '0.5rem',
    borderBottomRightRadius: '0.5rem',
  } as React.CSSProperties,
  
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: '100%',
  } as React.CSSProperties,
  
  uploadPlaceholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: '1rem',
    textAlign: 'center',
  } as React.CSSProperties,
  
  placeholderIcon: {
    color: '#9ca3af',
  } as React.CSSProperties,
  
  placeholderTitle: {
    fontSize: '1.25rem',
    fontWeight: 600,
    margin: 0,
  } as React.CSSProperties,
  
  placeholderText: {
    color: '#9ca3af',
    margin: 0,
  } as React.CSSProperties,
  
  uploadButton: {
    display: 'flex',
    alignItems: 'center',
  } as React.CSSProperties,
  
  image: {
    objectFit: 'contain',
  } as React.CSSProperties,
  
  extractingOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    borderRadius: '0.5rem',
  } as React.CSSProperties,
  
  spinner: {
    height: '3rem',
    width: '3rem',
    animation: 'spin 1s linear infinite',
    color: '#3b82f6',
  } as React.CSSProperties,
  
  extractingText: {
    marginTop: '1rem',
    fontSize: '1.125rem',
    fontWeight: 600,
  } as React.CSSProperties,
  
  sidebar: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  } as React.CSSProperties,
  
  controlsCard: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  } as React.CSSProperties,
  
  controlsContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  } as React.CSSProperties,
  
  controlButton: {
    display: 'flex',
    alignItems: 'center',
  } as React.CSSProperties,
  
  hiddenInput: {
    display: 'none',
  } as React.CSSProperties,
  
  resultsCard: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  } as React.CSSProperties,
  
  resultsContent: {
    flex: 1,
    overflowY: 'auto',
    padding: 0,
  } as React.CSSProperties,
  
  loadingCell: {
    textAlign: 'center',
    color: '#9ca3af',
    height: '6rem',
  } as React.CSSProperties,
  
  loadingContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  } as React.CSSProperties,
  
  smallSpinner: {
    width: '1rem',
    height: '1rem',
    animation: 'spin 1s linear infinite',
  } as React.CSSProperties,
  
  emptyCell: {
    textAlign: 'center',
    color: '#9ca3af',
    height: '6rem',
  } as React.CSSProperties,
  
  panelBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
  } as React.CSSProperties,
  
  badgeIcon: {
    width: '0.75rem',
    height: '0.75rem',
  } as React.CSSProperties,
  
  dimensionCell: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
  } as React.CSSProperties,
  
  dimensionIcon: {
    width: '0.75rem',
    height: '0.75rem',
    color: '#9ca3af',
  } as React.CSSProperties,
  
  dimensionValue: {
    fontWeight: 600,
  } as React.CSSProperties,
};