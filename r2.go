package taskqueue

import (
	"context"
	"mime"
	"os"
	"path/filepath"
	"strings"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

// NewR2Client builds an S3-compatible client pointed at Cloudflare R2.
// Returns nil if any required env var is missing.
func NewR2Client() *s3.Client {
	endpoint := os.Getenv("R2_ENDPOINT")
	accessKeyID := os.Getenv("R2_ACCESS_KEY_ID")
	secretKey := os.Getenv("R2_SECRET_ACCESS_KEY")
	if endpoint == "" || accessKeyID == "" || secretKey == "" {
		return nil
	}
	return s3.New(s3.Options{
		BaseEndpoint: aws.String(endpoint),
		Credentials:  credentials.NewStaticCredentialsProvider(accessKeyID, secretKey, ""),
		Region:       "auto",
	})
}

// R2Bucket returns the configured bucket name, defaulting to "savannah-deployments".
func R2Bucket() string {
	if b := os.Getenv("R2_BUCKET"); b != "" {
		return b
	}
	return "savannah-deployments"
}

// UploadDirToR2 recursively uploads every file under localDir to the R2 bucket
// with keys prefixed by keyPrefix (e.g. "forestguard2.savannahcloud.com/").
func UploadDirToR2(ctx context.Context, client *s3.Client, bucket, localDir, keyPrefix string) error {
	return filepath.Walk(localDir, func(path string, info os.FileInfo, err error) error {
		if err != nil || info.IsDir() {
			return err
		}
		rel, _ := filepath.Rel(localDir, path)
		key := keyPrefix + strings.ReplaceAll(rel, string(filepath.Separator), "/")

		f, err := os.Open(path)
		if err != nil {
			return err
		}
		defer f.Close()

		ct := mime.TypeByExtension(filepath.Ext(path))
		if ct == "" {
			ct = "application/octet-stream"
		}

		_, err = client.PutObject(ctx, &s3.PutObjectInput{
			Bucket:      aws.String(bucket),
			Key:         aws.String(key),
			Body:        f,
			ContentType: aws.String(ct),
		})
		return err
	})
}
